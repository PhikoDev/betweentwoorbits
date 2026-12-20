import { randomBytes, randomUUID } from 'node:crypto'
import { and, eq, inArray, isNull, lt, or } from 'drizzle-orm'
import type Stripe from 'stripe'
import { computeOrbits, type SignId } from '~/lib/orbits'
import { revealCopy } from '~/lib/reveal/copy'
import { renderPrintPdf, renderPrintPng, renderPrintRaster } from '~/lib/render/printFiles'
import { THEMES, type ThemeId } from '~/lib/themes'
import type { PodRecipient } from '~/lib/pod/types'
import { DOWNLOAD_DAYS, FRAME_COLORS, PRODUCTS, zoneFor, type FrameColor, type ProductId } from '~/config/products'
import { orders, type Order } from '../db/schema'

const DAY = 86_400_000
/** A render that has not finished after this long is assumed dead and may be retried. */
const STALE_CLAIM_MS = 5 * 60_000

export const ORDER_FILES = {
  png: { key: 'print.png', type: 'image/png', label: 'PNG, 300 dpi, 40 × 50 cm' },
  pdf: { key: 'print.pdf', type: 'application/pdf', label: 'Vector PDF, 40 × 50 cm' },
} as const
export type OrderFileId = keyof typeof ORDER_FILES
/** The file the print service downloads. */
const POD_FILE = 'pod.jpg'

const files = () => useStorage('orders')
const fileKey = (orderId: string, name: string) => `${orderId}:${name}`
const token = () => randomBytes(24).toString('base64url')

export function newOrderId(): string {
  return randomUUID()
}

export async function findOrder(where: { id?: string; sessionId?: string; token?: string; assetToken?: string }): Promise<Order | undefined> {
  const cond = where.id ? eq(orders.id, where.id)
    : where.sessionId ? eq(orders.stripeSessionId, where.sessionId)
    : where.token ? eq(orders.downloadToken, where.token)
    : where.assetToken ? eq(orders.assetToken, where.assetToken)
    : undefined
  if (!cond) return undefined
  const [row] = await useDb().select().from(orders).where(cond).limit(1)
  return row
}

interface Shipping { name: string; phone?: string; address: PodRecipient['address'] }

/** What we need from a paid Checkout Session: the email, and for prints the address. */
export function paidDetails(session: Stripe.Checkout.Session): { email: string | null; shipping: Shipping | null } {
  const details = session.collected_information?.shipping_details
    ?? (session as unknown as { shipping_details?: Stripe.Checkout.Session.CollectedInformation.ShippingDetails }).shipping_details
  const a = details?.address
  return {
    email: session.customer_details?.email ?? null,
    shipping: details && a?.line1 && a.postal_code && a.city && a.country
      ? {
          name: details.name,
          phone: session.customer_details?.phone ?? undefined,
          address: { line1: a.line1, line2: a.line2 ?? undefined, postalCode: a.postal_code, city: a.city, state: a.state ?? undefined, country: a.country },
        }
      : null,
  }
}

/** pending → paid. Safe to call more than once. */
export async function markPaid(orderId: string, d: { email: string | null; shipping: Shipping | null }): Promise<void> {
  await useDb().update(orders)
    .set({ status: 'paid', email: d.email, shipping: d.shipping ? JSON.stringify(d.shipping) : null, paidAt: Date.now() })
    .where(and(eq(orders.id, orderId), eq(orders.status, 'pending')))
}

export function geometryFor(o: Order) {
  return computeOrbits({
    sign: o.sign as SignId,
    birthDate: o.birthDate!,
    duration: o.duration === 'sinceBirth' ? 'sinceBirth' : 'cycle',
    endDate: o.endDate ?? undefined,
    partner: o.birthDate2 ? { birthDate: o.birthDate2, sign: (o.sign2 ?? undefined) as SignId | undefined } : undefined,
  })
}

const printText = (o: Order) => ({ name: o.name ?? undefined, name2: o.name2 ?? undefined, time: o.birthTime ?? undefined, place: o.place ?? undefined })
const captionOf = (o: Order) => revealCopy(geometryFor(o), o.name ?? undefined, o.name2 ?? undefined).caption
const themeOf = (o: Order) => THEMES[(o.theme as ThemeId) ?? 'lavender'] ?? THEMES.lavender

/**
 * Makes what was bought: the download for files, the print order for prints. Runs once per
 * order even when the webhook and the success page arrive together: the claim below only
 * succeeds for one caller.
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
    return claimed.kind === 'physical' ? await submitPrint(claimed) : await prepareDownload(claimed)
  } catch (e) {
    await db.update(orders).set({ status: 'paid', claimedAt: null }).where(eq(orders.id, orderId))
    if (claimed.kind === 'physical') await notifyAdmin(`Print order ${orderId} failed`, String((e as Error).stack ?? e))
    throw e
  }
}

async function prepareDownload(o: Order): Promise<Order['status']> {
  const db = useDb()
  const geom = geometryFor(o)
  await files().setItemRaw(fileKey(o.id, ORDER_FILES.png.key), await renderPrintPng(geom, printText(o), themeOf(o)))
  await files().setItemRaw(fileKey(o.id, ORDER_FILES.pdf.key), renderPrintPdf(geom, printText(o), themeOf(o)))

  const downloadToken = token()
  const readyAt = Date.now()
  await db.update(orders)
    .set({ status: 'ready', downloadToken, readyAt, expiresAt: readyAt + DOWNLOAD_DAYS * DAY })
    .where(eq(orders.id, o.id))

  if (o.email) {
    const { public: { siteUrl } } = useRuntimeConfig()
    try {
      await sendMail(downloadMail(o.email, `${siteUrl}/download/${downloadToken}`, captionOf(o), DOWNLOAD_DAYS))
      await db.update(orders).set({ emailedAt: Date.now() }).where(eq(orders.id, o.id))
    } catch (e) {
      // The files are ready and the success page links to them; a failed mail must not undo that.
      console.error(`[orders] mail for ${o.id} failed`, e)
    }
  }
  return 'ready'
}

async function submitPrint(o: Order): Promise<Order['status']> {
  const db = useDb()
  const product = PRODUCTS[o.product as ProductId]
  if (!product?.pod) throw new Error(`Product ${o.product} has no print spec`)
  const shipping = o.shipping ? (JSON.parse(o.shipping) as Shipping) : null
  if (!shipping) throw new Error('No shipping address on a paid print order')

  // The file the printer downloads: JPEG at the product's print size.
  const geom = geometryFor(o)
  const [w, h] = product.pod.pixels
  await files().setItemRaw(fileKey(o.id, POD_FILE), await renderPrintRaster(geom, printText(o), themeOf(o), w, h, 'jpeg'))

  const assetToken = o.assetToken ?? token()
  const callbackToken = o.callbackToken ?? token()
  await db.update(orders).set({ assetToken, callbackToken }).where(eq(orders.id, o.id))

  const { public: { siteUrl } } = useRuntimeConfig()
  const pod = usePod()
  const frame = o.frame as FrameColor | null
  const { id: podOrderId } = await pod.createOrder({
    reference: o.id, // also the idempotency key: a retry never prints twice
    item: {
      sku: product.pod.sku,
      copies: 1,
      attributes: { ...product.pod.attributes, ...(frame ? { color: frame } : {}) },
    },
    assetUrl: `${siteUrl}/api/pod/asset/${assetToken}.jpg`,
    callbackUrl: `${siteUrl}/api/pod/callback/${o.id}/${callbackToken}`,
    shippingMethod: 'Standard',
    recipient: { name: shipping.name, email: o.email ?? undefined, phone: shipping.phone, address: shipping.address },
  })
  await db.update(orders)
    .set({ status: 'submitted', podProvider: pod.name, podOrderId, submittedAt: Date.now() })
    .where(eq(orders.id, o.id))

  if (o.email) {
    const what = frame ? `${product.label} in ${FRAME_COLORS[frame].label.toLowerCase()}` : product.label
    const zone = zoneFor(o.shipCountry ?? '')
    await sendMail(printOrderedMail(o.email, what, captionOf(o), zone?.days ?? [5, 12]))
      .then(() => db.update(orders).set({ emailedAt: Date.now() }).where(eq(orders.id, o.id)))
      .catch((e) => console.error(`[orders] mail for ${o.id} failed`, e))
  }
  return 'submitted'
}

/** Asks the print service where a print is, and tells the buyer once it ships. */
export async function refreshPrintOrder(o: Order): Promise<void> {
  if (!o.podOrderId || o.kind !== 'physical') return
  const db = useDb()
  const s = await usePod().getStatus(o.podOrderId)
  const issues = s.issues.join('\n') || null
  await db.update(orders).set({ podStage: s.stage, podIssues: issues }).where(eq(orders.id, o.id))
  if (issues && issues !== o.podIssues) await notifyAdmin(`Print order ${o.id} has issues`, issues)

  if (s.stage === 'cancelled' && o.status !== 'cancelled') {
    await db.update(orders).set({ status: 'cancelled' }).where(eq(orders.id, o.id))
    await notifyAdmin(`Print order ${o.id} was cancelled`, `Prodigi order ${o.podOrderId}. Refund or reorder by hand.`)
    return
  }

  const shipped = s.shipments.find((x) => /shipped/i.test(x.status))
  if (!shipped) return
  // Only the caller that sets shippedAt sends the mail.
  const [first] = await db.update(orders)
    .set({ status: 'shipped', shippedAt: Date.now(), carrier: shipped.carrier ?? null, trackingNumber: shipped.trackingNumber ?? null, trackingUrl: shipped.trackingUrl ?? null })
    .where(and(eq(orders.id, o.id), isNull(orders.shippedAt)))
    .returning()
  if (first?.email) {
    const caption = captionOf(first)
    await sendMail(printShippedMail(first.email, caption, { url: shipped.trackingUrl, number: shipped.trackingNumber, carrier: shipped.carrier }))
      .catch((e) => console.error(`[orders] shipped mail for ${o.id} failed`, e))
  }
}

/** Safety net for missed callbacks: refresh every print still on its way to the buyer. */
export async function refreshOpenPrintOrders(): Promise<number> {
  const open = await useDb().select().from(orders).where(eq(orders.status, 'submitted'))
  for (const o of open) {
    await refreshPrintOrder(o).catch((e) => console.error(`[orders] refresh ${o.id} failed`, e))
  }
  return open.length
}

export async function readOrderFile(o: Order, file: OrderFileId): Promise<Buffer | null> {
  const raw = await files().getItemRaw(fileKey(o.id, ORDER_FILES[file].key))
  return raw ? Buffer.from(raw as ArrayBuffer) : null
}

export async function readPrintAsset(o: Order): Promise<Buffer | null> {
  const raw = await files().getItemRaw(fileKey(o.id, POD_FILE))
  return raw ? Buffer.from(raw as ArrayBuffer) : null
}

/**
 * Clears what we no longer need: unpaid checkouts after a day; for downloads, the files and
 * drawing inputs once the link expires; for prints, the files, inputs and address 30 days
 * after shipping or cancelling. Payment facts and the country stay for bookkeeping.
 */
export async function purgeOrders(now = Date.now()): Promise<{ abandoned: number; expired: number }> {
  const db = useDb()
  const abandoned = await db.delete(orders)
    .where(and(eq(orders.status, 'pending'), lt(orders.createdAt, now - DAY)))
    .returning({ id: orders.id })

  const cutoff = now - DOWNLOAD_DAYS * DAY
  const due = await db.select({ id: orders.id }).from(orders).where(or(
    and(eq(orders.status, 'ready'), lt(orders.expiresAt, now)),
    and(eq(orders.status, 'shipped'), lt(orders.shippedAt, cutoff)),
    and(eq(orders.status, 'cancelled'), lt(orders.paidAt, cutoff)),
  ))
  for (const { id } of due) {
    for (const name of [ORDER_FILES.png.key, ORDER_FILES.pdf.key, POD_FILE]) await files().removeItem(fileKey(id, name))
  }
  if (due.length) {
    await db.update(orders)
      .set({
        status: 'expired', purgedAt: now,
        birthDate: null, endDate: null, name: null, birthTime: null, place: null,
        birthDate2: null, sign2: null, name2: null,
        shipping: null, downloadToken: null, assetToken: null, callbackToken: null,
      })
      .where(inArray(orders.id, due.map((d) => d.id)))
  }
  return { abandoned: abandoned.length, expired: due.length }
}
