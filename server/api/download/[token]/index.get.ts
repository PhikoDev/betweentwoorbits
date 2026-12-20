/** GET /api/download/:token → what the download page shows. */
import { revealCopy } from '~/lib/reveal/copy'

export default defineEventHandler(async (event) => {
  const order = await requireReadyOrder(getRouterParam(event, 'token'))
  setHeader(event, 'cache-control', 'no-store')
  const copy = revealCopy(geometryFor(order), order.name ?? undefined, order.name2 ?? undefined)
  return {
    signature: copy.signature,
    caption: copy.caption,
    expiresAt: order.expiresAt,
    files: Object.entries(ORDER_FILES).map(([id, f]) => ({ id, label: f.label })),
  }
})
