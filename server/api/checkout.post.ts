/**
 * POST /api/checkout → { url } of a Stripe Checkout page.
 * The order row holds the drawing inputs; Stripe only gets the order id.
 */
import { eq } from 'drizzle-orm'
import { computeOrbits, isSignId, parseDate, signFromDate } from '~/lib/orbits'
import { revealCopy } from '~/lib/reveal/copy'
import { THEMES } from '~/lib/themes'
import { CURRENCY, FRAME_COLORS, PRODUCTS, SHIP_COUNTRIES, zoneFor, type FrameColor, type ProductId } from '~/config/products'
import type Stripe from 'stripe'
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
  const physical = product.kind === 'physical'
  // Files: the buyer must agree to immediate delivery (EU withdrawal rules for digital content).
  if (!physical && body.consent !== true) bad('Please confirm the immediate download first.')
  let country: string | null = null
  let frame: FrameColor | null = null
  if (physical) {
    country = typeof body.country === 'string' && SHIP_COUNTRIES.includes(body.country) ? body.country : bad('We do not ship to that country yet.')
    if (product.frameColors) {
      frame = product.frameColors.includes(body.frame as FrameColor) ? body.frame as FrameColor : bad('Choose a frame colour.')
    }
  }
  const zone = country ? zoneFor(country)! : null

  const birthDate = typeof body.date === 'string' ? body.date : bad('date is missing.')
  try { parseDate(birthDate) } catch { bad('date must be a real date as YYYY-MM-DD.') }
  if (birthDate < '1900-01-01') bad('Birthdays from 1900 onwards can be drawn.')
  const sign = typeof body.sign === 'string' && isSignId(body.sign) ? body.sign : signFromDate(birthDate)
  // Couples: a second birthday. Since-birth needs one shared start, so couples draw one cycle.
  let birthDate2: string | null = null
  if (body.date2 !== undefined && body.date2 !== null && body.date2 !== '') {
    birthDate2 = typeof body.date2 === 'string' ? body.date2 : bad('date2 must be a date.')
    try { parseDate(birthDate2) } catch { bad('date2 must be a real date as YYYY-MM-DD.') }
    if (birthDate2 < '1900-01-01') bad('Birthdays from 1900 onwards can be drawn.')
  }
  const sign2 = birthDate2 ? (typeof body.sign2 === 'string' && isSignId(body.sign2) ? body.sign2 : signFromDate(birthDate2)) : null
  const duration = !birthDate2 && body.duration === 'sinceBirth' ? 'sinceBirth' : 'cycle'
  let endDate: string | null = null
  if (duration === 'sinceBirth') {
    endDate = typeof body.today === 'string' ? body.today : new Date().toISOString().slice(0, 10)
    try { parseDate(endDate) } catch { bad('today must be a real date as YYYY-MM-DD.') }
    if (endDate <= birthDate) bad('today must be after the birthday.')
  }
  const theme = typeof body.theme === 'string' && body.theme in THEMES ? body.theme : 'lavender'
  const name = clean(body.name, 40)
  const name2 = birthDate2 ? clean(body.name2, 40) : null
  const birthTime = clean(body.time, 20)
  const place = clean(body.place, 60)

  const stripe = useStripe()
  const { public: { siteUrl } } = useRuntimeConfig()
  const id = newOrderId()
  const now = Date.now()
  await useDb().insert(orders).values({
    id, status: 'pending', kind: product.kind, product: product.id, amount: product.amount, currency: CURRENCY,
    sign, birthDate, duration, endDate, theme, name, birthTime, place,
    sign2, birthDate2, name2,
    frame, shipCountry: country, shippingAmount: zone?.amount ?? null,
    consentAt: physical ? null : now, createdAt: now,
  })

  const partner = birthDate2 ? { birthDate: birthDate2, sign: sign2 ?? undefined } : undefined
  const caption = revealCopy(computeOrbits({ sign, birthDate, duration, endDate: endDate ?? undefined, partner })).caption
  const itemName = `${product.label}${frame ? `, ${FRAME_COLORS[frame].label.toLowerCase()} frame` : ''}: ${caption}`
  const shippingParams: Partial<Stripe.Checkout.SessionCreateParams> = zone
    ? {
        shipping_address_collection: { allowed_countries: [country as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry] },
        phone_number_collection: { enabled: true },
        shipping_options: [{
          shipping_rate_data: {
            type: 'fixed_amount',
            display_name: 'Standard shipping',
            fixed_amount: { amount: zone.amount, currency: CURRENCY },
            delivery_estimate: {
              minimum: { unit: 'business_day', value: zone.days[0] },
              maximum: { unit: 'business_day', value: zone.days[1] },
            },
          },
        }],
      }
    : {}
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
          product_data: { name: itemName, description: product.summary },
        },
      }],
      success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/draw?d=${birthDate}${birthDate2 ? `&d2=${birthDate2}` : ''}${duration === 'sinceBirth' ? '&span=life' : ''}`,
      locale: 'auto',
      ...shippingParams,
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
