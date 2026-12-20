/**
 * POST /api/checkout → { url } of a Stripe Checkout page.
 * The order row holds the drawing inputs; Stripe only gets the order id.
 */
import { eq } from 'drizzle-orm'
import { computeOrbits, isSignId, parseDate, signFromDate } from '~/lib/orbits'
import { revealCopy } from '~/lib/reveal/copy'
import { THEMES } from '~/lib/themes'
import { CURRENCY, PRODUCTS, type ProductId } from '~/config/products'
import { orders } from '../db/schema'

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) || null : null

function bad(message: string): never {
  throw createError({ statusCode: 400, statusMessage: 'Bad request', message })
}

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  if (!body) bad('Send a JSON body.')

  const product = PRODUCTS[body.product as ProductId]
  if (!product?.available) bad('That product is not available yet.')
  if (body.consent !== true) bad('Please confirm the immediate download first.')

  const birthDate = typeof body.date === 'string' ? body.date : bad('date is missing.')
  try { parseDate(birthDate) } catch { bad('date must be a real date as YYYY-MM-DD.') }
  if (birthDate < '1900-01-01') bad('Birthdays from 1900 onwards can be drawn.')
  const sign = typeof body.sign === 'string' && isSignId(body.sign) ? body.sign : signFromDate(birthDate)
  const duration = body.duration === 'sinceBirth' ? 'sinceBirth' : 'cycle'
  let endDate: string | null = null
  if (duration === 'sinceBirth') {
    endDate = typeof body.today === 'string' ? body.today : new Date().toISOString().slice(0, 10)
    try { parseDate(endDate) } catch { bad('today must be a real date as YYYY-MM-DD.') }
    if (endDate <= birthDate) bad('today must be after the birthday.')
  }
  const theme = typeof body.theme === 'string' && body.theme in THEMES ? body.theme : 'lavender'
  const name = clean(body.name, 40)
  const birthTime = clean(body.time, 20)
  const place = clean(body.place, 60)

  const stripe = useStripe()
  const { public: { siteUrl } } = useRuntimeConfig()
  const id = newOrderId()
  const now = Date.now()
  await useDb().insert(orders).values({
    id, status: 'pending', product: product.id, amount: product.amount, currency: CURRENCY,
    sign, birthDate, duration, endDate, theme, name, birthTime, place,
    consentAt: now, createdAt: now,
  })

  const caption = revealCopy(computeOrbits({ sign, birthDate, duration, endDate: endDate ?? undefined })).caption
  let session
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      client_reference_id: id,
      metadata: { orderId: id },
      line_items: [{
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: product.amount,
          product_data: { name: `${product.label}: ${caption}`, description: product.summary },
        },
      }],
      success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/draw?d=${birthDate}${duration === 'sinceBirth' ? '&span=life' : ''}`,
      locale: 'auto',
    })
  } catch (e) {
    // No checkout, no order: do not keep the birthday.
    await useDb().delete(orders).where(eq(orders.id, id))
    console.error('[checkout] Stripe session failed', e)
    throw createError({ statusCode: 502, statusMessage: 'Payment provider error', message: 'The payment page could not be opened.' })
  }
  await useDb().update(orders).set({ stripeSessionId: session.id }).where(eq(orders.id, id))
  return { url: session.url }
})
