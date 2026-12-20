import { SIGNS, parseDate, signFromDate } from './signs'
import { helio, moonLongitude, sunLongitude, utDays } from './ephemeris'
import type { BodyId, OrbitGeometry, OrbitInput, Point, Segment } from './types'

export const DAYS_PER_YEAR = 365.256
export const DEFAULT_MAX_SEGMENTS = 20_000
/** Night mode: thin Sun→planet chords about every N days. */
const SUN_CHORD_DAYS = 6
/** Stylised ring radii for sun/moon mode (angles are real, radii are not). */
export const RING_OUTER = 1.0
export const RING_INNER = 0.62

/** Sidereal periods, days. Sun = Earth's year (as seen from Earth). */
export const PERIOD: Record<BodyId | 'earth', number> = {
  mercury: 87.969, venus: 224.701, earth: 365.256, mars: 686.98,
  jupiter: 4332.59, saturn: 10759.22, moon: 27.3217, sun: 365.256,
}

export const BODY_NAME: Record<BodyId | 'earth', string> = {
  mercury: 'Mercury', venus: 'Venus', earth: 'Earth', mars: 'Mars',
  jupiter: 'Jupiter', saturn: 'Saturn', moon: 'Moon', sun: 'Sun',
}

function names(mode: string, body: BodyId): [string, string] {
  if (mode === 'day') return ['Earth', BODY_NAME[body]]
  if (mode === 'night') return ['Sun', BODY_NAME[body]]
  return ['Sun', 'Moon']
}

function segmentCount(mode: string, samples: number, step: number): number {
  if (mode !== 'night') return samples
  return Math.max(0, samples - 1) + Math.ceil(samples / chordEvery(step))
}

function chordEvery(step: number): number {
  return Math.max(1, Math.floor(SUN_CHORD_DAYS / step))
}

/**
 * Where a ruling body stands, seen from the Sun. Planets: real heliocentric position.
 * Sun and Moon: their real geocentric direction on the stylised rings of sun/moon mode.
 */
function bodyPoint(body: BodyId, ut: number): Point {
  if (body === 'sun') { const l = sunLongitude(ut); return [RING_OUTER * Math.cos(l), RING_OUTER * Math.sin(l)] }
  if (body === 'moon') { const l = moonLongitude(ut); return [RING_INNER * Math.cos(l), RING_INNER * Math.sin(l)] }
  return helio(body, ut)
}

/** About this many lines per couple drawing, whatever the span. */
const COUPLE_TARGET_SEGMENTS = 1800

function computeCouple(input: OrbitInput & { partner: NonNullable<OrbitInput['partner']> }): OrbitGeometry {
  const a = SIGNS[input.sign]
  const bSign = input.partner.sign ?? signFromDate(input.partner.birthDate)
  const b = SIGNS[bSign]
  if (!a || !b) throw new Error('Unknown sign')
  const startA = utDays(input.birthDate)
  const startB = utDays(input.partner.birthDate)
  const span = (input.durationYears ?? Math.max(a.cycleYears, b.cycleYears)) * DAYS_PER_YEAR
  const maxSegments = input.maxSegments ?? DEFAULT_MAX_SEGMENTS
  let step = Math.max(1, Math.round((span / COUPLE_TARGET_SEGMENTS) * 2) / 2)
  while (Math.floor(span / step) > maxSegments) step = Math.round(step * 1.1 * 100) / 100
  const n = Math.max(2, Math.floor(span / step))

  const thin: Segment[] = []
  const thinT: number[] = []
  const track = { t: [] as number[], a: [] as Point[], b: [] as Point[] }
  let maxR = 0
  for (let i = 0; i < n; i++) {
    const t = i * step
    const pa = bodyPoint(a.body, startA + t)
    const pb = bodyPoint(b.body, startB + t)
    thin.push([pa, pb])
    thinT.push(t)
    track.t.push(t); track.a.push(pa); track.b.push(pb)
    maxR = Math.max(maxR, Math.hypot(pa[0], pa[1]), Math.hypot(pb[0], pb[1]))
  }

  return {
    sign: a.id,
    body: a.body,
    mode: 'couple',
    birthDate: input.birthDate,
    stepDays: step,
    spanDays: (n - 1) * step,
    thin,
    thinT,
    bold: [],
    boldT: [],
    track,
    names: [BODY_NAME[a.body], BODY_NAME[b.body]],
    periods: [PERIOD[a.body], PERIOD[b.body]],
    couple: {
      a: { sign: a.id, body: a.body, birthDate: input.birthDate },
      b: { sign: b.id, body: b.body, birthDate: input.partner.birthDate },
    },
    first: thin[0]!,
    bounds: { cx: 0, cy: 0, r: maxR * 1.05 },
  }
}

/** Pure: same input, same output. No DOM, no framework. */
export function computeOrbits(input: OrbitInput): OrbitGeometry {
  const info = SIGNS[input.sign]
  if (!info) throw new Error(`Unknown sign "${input.sign}"`)
  if (input.partner) return computeCouple({ ...input, partner: input.partner })
  const start = utDays(input.birthDate)
  const duration = input.duration ?? 'cycle'
  const maxSegments = input.maxSegments ?? DEFAULT_MAX_SEGMENTS

  let spanDays: number
  if (duration === 'sinceBirth') {
    if (!input.endDate) throw new Error('sinceBirth needs endDate (pass today explicitly)')
    parseDate(input.endDate)
    spanDays = utDays(input.endDate) - start
    if (spanDays <= 0) throw new Error('endDate must be after birthDate')
  } else {
    spanDays = (input.durationYears ?? info.cycleYears) * DAYS_PER_YEAR
  }

  // Raise the step until the drawing fits the segment budget.
  let step = info.stepDays
  while (segmentCount(info.mode, Math.floor(spanDays / step), step) > maxSegments) {
    step = Math.round(step * 1.1 * 100) / 100
  }
  const n = Math.max(2, Math.floor(spanDays / step))

  const thin: Segment[] = []
  const thinT: number[] = []
  const bold: Segment[] = []
  const boldT: number[] = []
  const track = { t: [] as number[], a: [] as Point[], b: [] as Point[] }
  const keep = (t: number, a: Point, b: Point) => { track.t.push(t); track.a.push(a); track.b.push(b) }

  if (info.mode === 'day') {
    const body = info.body as 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn'
    for (let i = 0; i < n; i++) {
      const t = i * step
      const seg: Segment = [helio('earth', start + t), helio(body, start + t)]
      thin.push(seg)
      thinT.push(t)
      keep(t, seg[0], seg[1])
    }
  } else if (info.mode === 'night') {
    const body = info.body as 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn'
    const every = chordEvery(step)
    let prev: Point | null = null
    for (let i = 0; i < n; i++) {
      const t = i * step
      const [ex, ey] = helio('earth', start + t)
      const [px, py] = helio(body, start + t)
      const p: Point = [px - ex, py - ey]
      keep(t, [-ex, -ey], p)
      if (i % every === 0) {
        thin.push([[-ex, -ey], p])
        thinT.push(t)
      }
      if (prev) {
        bold.push([prev, p])
        boldT.push(t)
      }
      prev = p
    }
  } else {
    const [rs, rm] = info.outer === 'sun' ? [RING_OUTER, RING_INNER] : [RING_INNER, RING_OUTER]
    for (let i = 0; i < n; i++) {
      const t = i * step
      const ls = sunLongitude(start + t)
      const lm = moonLongitude(start + t)
      const seg: Segment = [[rs * Math.cos(ls), rs * Math.sin(ls)], [rm * Math.cos(lm), rm * Math.sin(lm)]]
      thin.push(seg)
      thinT.push(t)
      keep(t, seg[0], seg[1])
    }
  }

  let maxR = 0
  for (const list of [thin, bold]) {
    for (const [a, b] of list) {
      maxR = Math.max(maxR, Math.hypot(a[0], a[1]), Math.hypot(b[0], b[1]))
    }
  }

  return {
    sign: info.id,
    body: info.body,
    mode: info.mode,
    birthDate: input.birthDate,
    stepDays: step,
    spanDays: (n - 1) * step,
    thin,
    thinT,
    bold,
    boldT,
    track,
    names: names(info.mode, info.body),
    periods: [PERIOD.earth, PERIOD[info.body]],
    first: thin[0]!,
    bounds: { cx: 0, cy: 0, r: maxR * 1.05 },
  }
}
