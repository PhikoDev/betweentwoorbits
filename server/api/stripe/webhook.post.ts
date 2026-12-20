/** POST /api/stripe/webhook: on a paid checkout, render the files and email the link. */
import type Stripe from 'stripe'

export default defineEventHandler(async (event) => {
  const { stripeWebhookSecret } = useRuntimeConfig()
  const signature = getHeader(event, 'stripe-signature')
  const raw = await readRawBody(event, false)
  if (!stripeWebhookSecret || !signature || !raw) {
    throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Missing signature.' })
  }

  let stripeEvent: Stripe.Event
  try {
    // Verifying needs no API call, only the webhook secret.
    stripeEvent = (await import('stripe')).default.webhooks.constructEvent(raw, signature, stripeWebhookSecret)
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'Invalid signature.' })
  }

  if (stripeEvent.type === 'checkout.session.completed' || stripeEvent.type === 'checkout.session.async_payment_succeeded') {
    const session = stripeEvent.data.object
    const orderId = session.client_reference_id ?? session.metadata?.orderId
    if (orderId && session.payment_status === 'paid') {
      await markPaid(orderId, session.customer_details?.email ?? null)
      // Throwing here returns 500, so Stripe retries later.
      await fulfilOrder(orderId)
    }
  }
  return { received: true }
})
