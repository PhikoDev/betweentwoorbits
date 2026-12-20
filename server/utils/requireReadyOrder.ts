import type { Order } from '../db/schema'

/** Looks up a download token; 404 if unknown, 410 once the download window has closed. */
export async function requireReadyOrder(token: string | undefined): Promise<Order> {
  const order = token && /^[\w-]{20,64}$/.test(token) ? await findOrder({ token }) : undefined
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'This download link is not valid.' })
  if (order.status !== 'ready' || !order.expiresAt || order.expiresAt < Date.now()) {
    throw createError({ statusCode: 410, statusMessage: 'Gone', message: 'This download link has expired.' })
  }
  return order
}
