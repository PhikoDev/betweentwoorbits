/** GET /api/download/:token → what the download page shows. */
import { revealCopy } from '~/lib/reveal/copy'
import { computeOrbits, type SignId } from '~/lib/orbits'

export default defineEventHandler(async (event) => {
  const order = await requireReadyOrder(getRouterParam(event, 'token'))
  setHeader(event, 'cache-control', 'no-store')
  const geom = computeOrbits({
    sign: order.sign as SignId,
    birthDate: order.birthDate!,
    duration: order.duration === 'sinceBirth' ? 'sinceBirth' : 'cycle',
    endDate: order.endDate ?? undefined,
  })
  const copy = revealCopy(geom, order.name ?? undefined)
  return {
    signature: copy.signature,
    caption: copy.caption,
    expiresAt: order.expiresAt,
    files: Object.entries(ORDER_FILES).map(([id, f]) => ({ id, label: f.label })),
  }
})
