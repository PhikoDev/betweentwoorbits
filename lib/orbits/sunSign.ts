/**
 * The tropical sun sign from the Sun's real position (ecliptic longitude of date), not from
 * fixed date ranges: the day the Sun changes sign shifts from year to year. On the day of a
 * change the sign depends on the time and place of birth, so the caller has to ask.
 * Pure: uses astronomy-engine and the standard Intl time-zone data, no DOM.
 */
import * as A from 'astronomy-engine'
import { parseDate } from './signs'
import type { SignId } from './types'

/** In zodiac order: each takes 30° of ecliptic longitude, Aries from 0°. */
export const ZODIAC: readonly SignId[] = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
]

const HOUR = 3_600_000

/** The sign the Sun is in at this instant. */
export function signAt(when: Date): SignId {
  const lon = A.SunPosition(A.MakeTime(when)).elon
  return ZODIAC[Math.floor((((lon % 360) + 360) % 360) / 30)]!
}

/** How far `timeZone` is ahead of UTC at instant `ms` (historical rules included), in ms. */
export function zoneOffset(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(ms))
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return wall - Math.floor(ms / 1000) * 1000
}

/** The instant of a wall-clock time ("HH:MM") on a date in a time zone. */
export function zonedToUtc(iso: string, time: string, timeZone: string): Date {
  const { y, m, d } = parseDate(iso)
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) throw new Error(`Invalid time "${time}", expected HH:MM`)
  const wall = Date.UTC(y, m - 1, d, Number(match[1]), Number(match[2]))
  // Twice: the offset at the guess can differ from the offset at the answer around a clock change.
  let utc = wall - zoneOffset(wall, timeZone)
  utc = wall - zoneOffset(utc, timeZone)
  return new Date(utc)
}

export interface SignChange {
  /** When the Sun moved into the new sign. */
  at: Date
  before: SignId
  after: SignId
}

/**
 * The Sun's change of sign on this calendar date, if it falls on that date anywhere on Earth
 * (from 00:00 at UTC+14 to 24:00 at UTC−12). Null on every other day.
 */
export function signChangeOn(iso: string): SignChange | null {
  const { y, m, d } = parseDate(iso)
  const start = Date.UTC(y, m - 1, d) - 14 * HOUR
  const end = Date.UTC(y, m - 1, d + 1) + 12 * HOUR
  const before = signAt(new Date(start))
  const after = signAt(new Date(end))
  if (before === after) return null
  const t = A.SearchSunLongitude(ZODIAC.indexOf(after) * 30, A.MakeTime(new Date(start)), 3)
  return t ? { at: t.date, before, after } : null
}

/** The sign of someone born at `time` ("HH:MM") on `iso`, in `timeZone`. */
export function signAtBirth(iso: string, time: string, timeZone: string): SignId {
  return signAt(zonedToUtc(iso, time, timeZone))
}

/**
 * The sign for a birthday without a time: exact on every day but the Sun's change of sign.
 * On that day it gives the sign at 12:00 UTC, as a default the visitor can correct.
 */
export function signFromDate(iso: string): SignId {
  const { y, m, d } = parseDate(iso)
  return signAt(new Date(Date.UTC(y, m - 1, d, 12)))
}

/** The calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function dateIn(when: Date, timeZone: string): string {
  return new Date(when.getTime() + zoneOffset(when.getTime(), timeZone)).toISOString().slice(0, 10)
}

/** The Sun's change of sign during this date in one time zone, or null. */
export function signChangeIn(iso: string, timeZone: string): SignChange | null {
  const change = signChangeOn(iso)
  return change && dateIn(change.at, timeZone) === iso ? change : null
}

/** The sign for someone born on `iso` in `timeZone` when the time doesn't matter (no change that day there). */
export function signOnDay(iso: string, timeZone: string): SignId {
  return signAt(zonedToUtc(iso, '12:00', timeZone))
}
