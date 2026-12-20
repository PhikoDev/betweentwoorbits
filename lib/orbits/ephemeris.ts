import * as A from 'astronomy-engine'
import type { BodyId, Point } from './types'
import { parseDate } from './signs'

const MS_PER_DAY = 86_400_000
const J2000_NOON = Date.UTC(2000, 0, 1, 12)

/** Days since J2000 (UT) for the given date at 12:00 UTC. Always an integer. */
export function utDays(iso: string): number {
  const { y, m, d } = parseDate(iso)
  return Math.round((Date.UTC(y, m - 1, d, 12) - J2000_NOON) / MS_PER_DAY)
}

const EQJ_TO_ECL = A.Rotation_EQJ_ECL()

const BODY: Record<Exclude<BodyId, 'sun' | 'moon'> | 'earth', A.Body> = {
  mercury: A.Body.Mercury,
  venus: A.Body.Venus,
  earth: A.Body.Earth,
  mars: A.Body.Mars,
  jupiter: A.Body.Jupiter,
  saturn: A.Body.Saturn,
}

function toEcliptic(v: A.Vector): Point {
  const e = A.RotateVector(EQJ_TO_ECL, v)
  return [e.x, e.y]
}

/** Heliocentric position projected on the J2000 mean ecliptic, AU. */
export function helio(body: keyof typeof BODY, ut: number): Point {
  return toEcliptic(A.HelioVector(BODY[body], A.MakeTime(ut)))
}

/** Geocentric ecliptic longitude of the Moon, radians (J2000 mean ecliptic). */
export function moonLongitude(ut: number): number {
  const [x, y] = toEcliptic(A.GeoMoon(A.MakeTime(ut)))
  return Math.atan2(y, x)
}

/** Geocentric ecliptic longitude of the Sun, radians (J2000 mean ecliptic). */
export function sunLongitude(ut: number): number {
  const [x, y] = helio('earth', ut)
  return Math.atan2(-y, -x)
}
