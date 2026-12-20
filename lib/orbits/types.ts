/** A point in the ecliptic plane, in AU (sun/moon mode: stylised ring units). */
export type Point = [x: number, y: number]
export type Segment = [Point, Point]

export type SignId =
  | 'aries' | 'taurus' | 'gemini' | 'cancer' | 'leo' | 'virgo'
  | 'libra' | 'scorpio' | 'sagittarius' | 'capricorn' | 'aquarius' | 'pisces'

export type BodyId = 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'sun' | 'moon'

/**
 * day = heliocentric chords, night = geocentric loops, sunmoon = two stylised rings,
 * couple = two people's planets joined, each from its owner's birthday.
 */
export type DrawMode = 'day' | 'night' | 'sunmoon' | 'couple'

export type Duration = 'cycle' | 'sinceBirth'

export interface SignInfo {
  id: SignId
  body: BodyId
  mode: DrawMode
  /** sunmoon only: which body sits on the outer ring. */
  outer?: 'sun' | 'moon'
  cycleYears: number
  stepDays: number
  /** Inclusive MVP date range, [month, day] (1-based month). */
  from: [number, number]
  to: [number, number]
}

export interface OrbitInput {
  sign: SignId
  /** ISO date, YYYY-MM-DD. Sampled at 12:00 UTC. */
  birthDate: string
  duration?: Duration
  /** Overrides the sign's cycle length (cycle mode only). */
  durationYears?: number
  /** End date for sinceBirth, YYYY-MM-DD. Required there, so output stays deterministic. */
  endDate?: string
  /** Hard cap on thin + bold segments; the step is raised to fit. Default 20 000. */
  maxSegments?: number
  /** Couples: the second person. Their planet starts from their own birthday. Cycle only. */
  partner?: { birthDate: string; sign?: SignId }
}

export interface Person {
  sign: SignId
  body: BodyId
  birthDate: string
}

export interface Bounds {
  /** Centre: the Sun (day, sunmoon) or Earth (night). Always the origin. */
  cx: number
  cy: number
  /** Max point distance × 1.05. */
  r: number
}

export interface OrbitGeometry {
  sign: SignId
  body: BodyId
  mode: DrawMode
  birthDate: string
  stepDays: number
  /** Days covered, from the birthday. */
  spanDays: number
  /** Thin segments, in time order. */
  thin: Segment[]
  /** Day offset (from the birthday) of each thin segment. */
  thinT: number[]
  /** Bold path segments (night mode), in time order. */
  bold: Segment[]
  boldT: number[]
  /**
   * The two moving bodies, sampled every step (same frame as the drawing).
   * day: a = Earth, b = planet. night: a = Sun, b = planet (Earth at the centre).
   * sunmoon: a = Sun ring, b = Moon ring.
   */
  track: { t: number[]; a: Point[]; b: Point[] }
  /** Display names for track.a / track.b. */
  names: [string, string]
  /** Sidereal periods in days for track.a / track.b (orbit outlines and tones). */
  periods: [number, number]
  /** Couples: both people (sign, body and birthDate above repeat person a). */
  couple?: { a: Person; b: Person }
  /** "Your line": the birthday segment. Drawn last, in gold. */
  first: Segment
  bounds: Bounds
}
