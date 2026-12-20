import { randomBytes, randomUUID } from 'node:crypto'
import { and, eq, inArray, lt, or } from 'drizzle-orm'
import { computeOrbits, type SignId } from '~/lib/orbits'
import { revealCopy } from '~/lib/reveal/copy'
import { renderPrintPdf, renderPrintPng } from '~/lib/render/printFiles'
import { THEMES, type ThemeId } from '~/lib/themes'
import { DOWNLOAD_DAYS } from '~/config/products'
import { orders, type Order } from '../db/schema'

const DAY = 86_400_000
/** A render that has not finished after this long is assumed dead and may be retried. */
const STALE_CLAIM_MS = 5 * 60_000

export const ORDER_FILES = {
  png: { key: 'print.png', type: 'image/png', label: 'PNG, 300 dpi, 40 × 50 cm' },
  pdf: { key: 'print.pdf', type: 'application/pdf', label: 'Vector PDF, 40 × 50 cm' },
} as const
export type OrderFileId = keyof typeof ORDER_FILES

const files = () => useStorage('orders')
const fileKey = (orderId: string, file: OrderFileId) => `${orderId}:${ORDER_FILES[file].key}`

export function newOrderId(): string {
  return randomUUID()
}

export async function findOrder(where: { id?: string; sessionId?: string; token?: string }): Promise<Order | undefined> {
  const cond = where.id ? eq(orders.id, where.id)
    : where.sessionId ? eq(orders.stripeSessionId, where.sessionId)
    : where.token ? eq(orders.downloadToken, where.token)
    : undefined
  if (!cond) return undefined
  const [row] = await useDb().select().from(orders).where(cond).limit(1)
  return row
}

/** pending → paid. Safe to call more than once. */
export async function markPaid(orderId: string, email: string | null): Promise<void> {
  await useDb().update(orders)
    .set({ status: 'paid', email, paidAt: Date.now() })
    .where(and(eq(orders.id, orderId), eq(orders.status, 'pending')))
}

function geometryFor(o: Order) {
  return computeOrbits({
    sign: o.sign as SignId,
    birthDate: o.birthDate!,
    duration: o.duration === 'sinceBirth' ? 'sinceBirth' : 'cycle',
    endDate: o.endDate ?? undefined,
  })
}

/**
 * Renders and stores the files, then emails the link. Runs once per order even when the
 * webhook and the success page arrive together: the update below only succeeds for one caller.
 */
export async function fulfilOrder(orderId: string): Promise<Order['status']> {
  const db = useDb()
  const now = Date.now()
  const [claimed] = await db.update(orders)
    .set({ status: 'rendering', claimedAt: now })
    .where(and(
      eq(orders.id, orderId),
      or(eq(orders.status, 'paid'), and(eq(orders.status, 'rendering'), lt(orders.claimedAt, now - STALE_CLAIM_MS))),
    ))
    .returning()
  if (!claimed) return (await findOrder({ id: orderId }))?.status ?? 'pending'

  try {
    const geom = geometryFor(claimed)
    const theme = THEMES[(claimed.theme as ThemeId) ?? 'lavender'] ?? THEMES.lavender
    const text = { name: claimed.name ?? undefined, time: claimed.birthTime ?? undefined, place: claimed.place ?? undefined }
    await files().setItemRaw(fileKey(orderId, 'png'), await renderPrintPng(geom, text, theme))
    await files().setItemRaw(fileKey(orderId, 'pdf'), renderPrintPdf(geom, text, theme))

    const token = randomBytes(24).toString('base64url')
    const readyAt = Date.now()
    await db.update(orders)
      .set({ status: 'ready', downloadToken: token, readyAt, expiresAt: readyAt + DOWNLOAD_DAYS * DAY })
      .where(eq(orders.id, orderId))

    if (claimed.email) {
      const { public: { siteUrl } } = useRuntimeConfig()
      try {
        await sendMail(downloadMail(claimed.email, `${siteUrl}/download/${token}`, revealCopy(geom, claimed.name ?? undefined).caption, DOWNLOAD_DAYS))
        await db.update(orders).set({ emailedAt: Date.now() }).where(eq(orders.id, orderId))
      } catch (e) {
        // The files are ready and the success page links to them; a failed mail must not undo that.
        console.error(`[orders] mail for ${orderId} failed`, e)
      }
    }
    return 'ready'
  } catch (e) {
    await db.update(orders).set({ status: 'paid', claimedAt: null }).where(eq(orders.id, orderId))
    throw e
  }
}

export async function readOrderFile(o: Order, file: OrderFileId): Promise<Buffer | null> {
  const raw = await files().getItemRaw(fileKey(o.id, file))
  return raw ? Buffer.from(raw as ArrayBuffer) : null
}

/**
 * Clears what we no longer need: unpaid checkouts after a day, and for expired downloads
 * the files and the drawing inputs. Payment facts stay for bookkeeping.
 */
export async function purgeOrders(now = Date.now()): Promise<{ abandoned: number; expired: number }> {
  const db = useDb()
  const abandoned = await db.delete(orders)
    .where(and(eq(orders.status, 'pending'), lt(orders.createdAt, now - DAY)))
    .returning({ id: orders.id })

  const due = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.status, 'ready'), lt(orders.expiresAt, now)))
  for (const { id } of due) {
    for (const f of Object.keys(ORDER_FILES) as OrderFileId[]) await files().removeItem(fileKey(id, f))
  }
  if (due.length) {
    await db.update(orders)
      .set({ status: 'expired', purgedAt: now, birthDate: null, endDate: null, name: null, birthTime: null, place: null, downloadToken: null })
      .where(inArray(orders.id, due.map((d) => d.id)))
  }
  return { abandoned: abandoned.length, expired: due.length }
}
