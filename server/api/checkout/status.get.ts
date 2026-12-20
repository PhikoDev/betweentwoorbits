/**
 * GET /api/checkout/status?session_id=… → { kind, status, token? }
 * The success page polls this. If the webhook has not arrived yet, ask Stripe directly
 * and fulfil from here: whichever comes first does the work, once.
 */
export default defineEventHandler(async (event) => {
  const sessionId = getQuery(event).session_id
  if (typeof sessionId !== 'string' || !sessionId.startsWith('cs_')) {
    throw createError({ statusCode: 400, statusMessage: 'Bad request', message: 'session_id is missing.' })
  }
  setHeader(event, 'cache-control', 'no-store')
  let order = await findOrder({ sessionId })
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'No order for this checkout.' })

  if (order.status === 'pending') {
    const session = await useStripe().checkout.sessions.retrieve(sessionId)
    if (session.payment_status === 'paid') await markPaid(order.id, paidDetails(session))
  }
  order = (await findOrder({ id: order.id }))!
  if (order.status === 'paid') {
    await fulfilOrder(order.id)
    order = (await findOrder({ id: order.id }))!
  }
  return {
    kind: order.kind,
    status: order.status,
    token: order.status === 'ready' ? order.downloadToken : undefined,
    email: order.email ?? undefined,
  }
})
