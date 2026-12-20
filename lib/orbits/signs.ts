import type { SignId, SignInfo } from './types'

/**
 * SPEC §2. Every planet sign is drawn the same way (planet and Earth, seen from the Sun); two
 * signs share each planet and so share its cycle and step. Cancer and Leo: the Sun and the Moon.
 */
export const SIGNS: Record<SignId, SignInfo> = {
  aries:       { id: 'aries',       body: 'mars',    mode: 'day',   cycleYears: 15,   stepDays: 6,   from: [3, 21],  to: [4, 19] },
  taurus:      { id: 'taurus',      body: 'venus',   mode: 'day',   cycleYears: 8,    stepDays: 4,   from: [4, 20],  to: [5, 20] },
  gemini:      { id: 'gemini',      body: 'mercury', mode: 'day',   cycleYears: 6.3,  stepDays: 1.5, from: [5, 21],  to: [6, 20] },
  cancer:      { id: 'cancer',      body: 'moon',    mode: 'sunmoon', outer: 'moon', cycleYears: 1, stepDays: 1, from: [6, 21], to: [7, 22] },
  leo:         { id: 'leo',         body: 'sun',     mode: 'sunmoon', outer: 'sun',  cycleYears: 1, stepDays: 1, from: [7, 23], to: [8, 22] },
  virgo:       { id: 'virgo',       body: 'mercury', mode: 'day',   cycleYears: 6.3,  stepDays: 1.5,  from: [8, 23],  to: [9, 22] },
  libra:       { id: 'libra',       body: 'venus',   mode: 'day',   cycleYears: 8,    stepDays: 4,   from: [9, 23],  to: [10, 22] },
  scorpio:     { id: 'scorpio',     body: 'mars',    mode: 'day',   cycleYears: 15,   stepDays: 6,   from: [10, 23], to: [11, 21] },
  sagittarius: { id: 'sagittarius', body: 'jupiter', mode: 'day',   cycleYears: 12,   stepDays: 8,   from: [11, 22], to: [12, 21] },
  capricorn:   { id: 'capricorn',   body: 'saturn',  mode: 'day',   cycleYears: 29.5, stepDays: 12,  from: [12, 22], to: [1, 19] },
  aquarius:    { id: 'aquarius',    body: 'saturn',  mode: 'day',   cycleYears: 29.5, stepDays: 12,  from: [1, 20],  to: [2, 18] },
  pisces:      { id: 'pisces',      body: 'jupiter', mode: 'day',   cycleYears: 12,   stepDays: 8,   from: [2, 19],  to: [3, 20] },
}

export const SIGN_IDS = Object.keys(SIGNS) as SignId[]

export function isSignId(s: string): s is SignId {
  return s in SIGNS
}

/** Parses YYYY-MM-DD strictly. Throws on anything else or an impossible date. */
export function parseDate(iso: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) throw new Error(`Invalid date "${iso}", expected YYYY-MM-DD`)
  const y = Number(match[1]), m = Number(match[2]), d = Number(match[3])
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`Invalid date "${iso}"`)
  }
  return { y, m, d }
}

const key = (m: number, d: number) => m * 100 + d

/** Tropical sun sign from fixed MVP date ranges (SPEC §2). */
export function signFromDate(iso: string): SignId {
  const { m, d } = parseDate(iso)
  const k = key(m, d)
  for (const s of SIGN_IDS) {
    const { from, to } = SIGNS[s]
    const a = key(...from), b = key(...to)
    if (a <= b ? k >= a && k <= b : k >= a || k <= b) return s
  }
  throw new Error(`No sign for ${iso}`) // unreachable: ranges cover the year
}
