/**
 * GET /api/og?d=YYYY-MM-DD[&s=sign][&d2=…][&s2=…][&n=…][&n2=…][&span=life]
 * The link-preview image for a shared drawing. Takes the same query as /draw, so it only ever
 * knows what the shared link already says. Nothing is stored. A missing or bad date gives the
 * site's own preview instead of an error, because chat apps show nothing for a failed image.
 */
import { computeOrbits, isSignId, signFromDate, type OrbitGeometry } from '~/lib/orbits'
import { shareText } from '~/lib/reveal/share'
import { renderShareCard } from '~/lib/render/shareCard'
import { THEMES } from '~/lib/themes'
import { birthdayError } from '~/utils/dates'

const DEFAULT_DRAWING = { sign: 'libra', birthDate: '1992-10-01' } as const

const one = (v: unknown) => (typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : undefined)
const cleanName = (v: unknown) => one(v)?.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || undefined

export default defineEventHandler((event) => {
  const q = getQuery(event)
  const d = one(q.d)
  const d2 = one(q.d2)
  const valid = (v?: string) => Boolean(v) && !birthdayError(v)

  let geom: OrbitGeometry | null = null
  if (valid(d)) {
    const couple = valid(d2)
    const today = new Date().toISOString().slice(0, 10)
    const sinceBirth = !couple && one(q.span) === 'life' && today > d!
    const s = one(q.s)
    const s2 = one(q.s2)
    geom = computeOrbits({
      sign: s && isSignId(s) ? s : signFromDate(d!),
      birthDate: d!,
      duration: sinceBirth ? 'sinceBirth' : 'cycle',
      endDate: sinceBirth ? today : undefined,
      partner: couple ? { birthDate: d2!, sign: s2 && isSignId(s2) ? s2 : undefined } : undefined,
    })
  }
  const text = shareText(geom, cleanName(q.n), geom?.couple ? cleanName(q.n2) : undefined)
  const image = renderShareCard(geom ?? computeOrbits(DEFAULT_DRAWING), text, THEMES.lavender)

  setHeader(event, 'content-type', 'image/jpeg')
  setHeader(event, 'content-length', image.length)
  // The same query always gives the same picture (since-birth only changes daily).
  setHeader(event, 'cache-control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800')
  return image
})
