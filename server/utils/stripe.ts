import Stripe from 'stripe'

let stripe: Stripe | undefined

export function useStripe(): Stripe {
  const { stripeSecretKey } = useRuntimeConfig()
  if (!stripeSecretKey) {
    throw createError({ statusCode: 503, statusMessage: 'Payments not set up', message: 'Payments are not set up yet.' })
  }
  stripe ??= new Stripe(stripeSecretKey)
  return stripe
}
