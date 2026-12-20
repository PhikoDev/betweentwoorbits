/**
 * POST /api/pod/callback/:orderId/:token: progress reports from the print service.
 * Prodigi does not sign callbacks, so the body is only a hint: we check the secret in the
 * URL and then ask Prodigi's API for the real status.
 */
import { timingSafeEqual } from 'node:crypto'

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export default defineEventHandler(async (event) => {
  const order = await findOrder({ id: getRouterParam(event, 'id') })
  const given = getRouterParam(event, 'token') ?? ''
  if (!order?.callbackToken || !same(order.callbackToken, given)) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }
  // A failure here returns 500, so the service retries later.
  await refreshPrintOrder(order)
  return { ok: true }
})
