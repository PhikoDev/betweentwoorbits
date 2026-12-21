import { describe, expect, it } from 'vitest'
import {
  SIGNS, SIGN_IDS, ZODIAC, computeOrbits, dateIn, parseDate, signAtBirth, signChangeIn, signChangeOn,
  signFromDate, signOnDay, utDays, zonedToUtc,
} from '../lib/orbits'
import { toSVG } from '../lib/render/svg'

describe('sun sign from the Sun\'s position', () => {
  it('finds the change of sign on 20 January 1992 and asks only that day', () => {
    const change = signChangeOn('1992-01-20')!
    expect(change.before).toBe('capricorn')
    expect(change.after).toBe('aquarius')
    // 19:32 UTC, 20:32 in Zürich.
    expect(change.at.toISOString().slice(0, 16)).toBe('1992-01-20T19:32')
    expect(signChangeIn('1992-01-20', 'Europe/Zurich')).not.toBeNull()
    expect(signChangeIn('1992-01-19', 'Europe/Zurich')).toBeNull()
    expect(signChangeIn('1992-01-21', 'Europe/Zurich')).toBeNull()
  })

  it('gives the sign for a time and place of birth', () => {
    expect(signAtBirth('1992-01-20', '14:00', 'Europe/Zurich')).toBe('capricorn')
    expect(signAtBirth('1992-01-20', '20:31', 'Europe/Zurich')).toBe('capricorn')
    expect(signAtBirth('1992-01-20', '20:34', 'Europe/Zurich')).toBe('aquarius')
    // Same clock time, other side of the world: already the next sign.
    expect(signAtBirth('1992-01-20', '14:00', 'America/Los_Angeles')).toBe('aquarius')
    expect(signOnDay('1992-01-21', 'Europe/Zurich')).toBe('aquarius')
  })

  it('turns local time into UTC with each zone\'s own history', () => {
    // Switzerland had no summer time in 1980; it did in 1992.
    expect(zonedToUtc('1980-07-01', '12:00', 'Europe/Zurich').toISOString()).toBe('1980-07-01T11:00:00.000Z')
    expect(zonedToUtc('1992-07-01', '12:00', 'Europe/Zurich').toISOString()).toBe('1992-07-01T10:00:00.000Z')
    expect(dateIn(new Date('1992-01-20T23:30:00Z'), 'Europe/Zurich')).toBe('1992-01-21')
  })

  it('handles the year wrap and leap day', () => {
    expect(signFromDate('1999-12-31')).toBe('capricorn')
    expect(signFromDate('2000-01-01')).toBe('capricorn')
    expect(signFromDate('2000-02-29')).toBe('pisces')
  })

  it('walks through the zodiac in order over a year, one change a month', () => {
    const order: string[] = []
    let changes = 0
    for (let d = new Date(Date.UTC(2000, 0, 1)); d.getUTCFullYear() === 2000; d.setUTCDate(d.getUTCDate() + 1)) {
      const iso = d.toISOString().slice(0, 10)
      const s = signFromDate(iso)
      if (order[order.length - 1] !== s) order.push(s)
      if (signChangeIn(iso, 'UTC')) changes++
    }
    const start = ZODIAC.indexOf('capricorn')
    expect(order).toEqual([...ZODIAC.slice(start), ...ZODIAC.slice(0, start), 'capricorn'])
    expect(changes).toBe(12)
  })

  it('rejects bad dates', () => {
    expect(() => parseDate('1992-02-30')).toThrow()
    expect(() => parseDate('14.06.1992')).toThrow()
  })
})

describe('computeOrbits', () => {
  const birth = '1992-06-14'

  it('J2000 noon is day 0', () => {
    expect(utDays('2000-01-01')).toBe(0)
  })

  for (const sign of SIGN_IDS) {
    it(`${sign}: segment counts follow cycle / step`, () => {
      const info = SIGNS[sign]
      const g = computeOrbits({ sign, birthDate: birth })
      const n = Math.floor((info.cycleYears * 365.256) / info.stepDays)
      expect(g.thin.length).toBe(n)
      expect(g.bold.length).toBe(0)
      expect(g.first).toBe(g.thin[0])
      expect(g.thinT[0]).toBe(0)
      expect(g.bounds.r).toBeGreaterThan(0)
    })
  }

  it('is deterministic: byte-identical SVG', () => {
    for (const sign of ['taurus', 'libra', 'leo'] as const) {
      const a = toSVG(computeOrbits({ sign, birthDate: birth }))
      const b = toSVG(computeOrbits({ sign, birthDate: birth }))
      expect(a).toBe(b)
    }
  })

  it('uses the real sky: Venus inferior conjunction 2020-06-03 lies on the Sun line', () => {
    // Night mode: Sun chord from -Earth to Venus-Earth. At inferior conjunction Venus is between.
    const g = computeOrbits({ sign: 'taurus', birthDate: '2020-06-03' })
    const [[sx, sy], [vx, vy]] = g.first
    const angle = Math.abs(Math.atan2(sx * vy - sy * vx, sx * vx + sy * vy))
    expect(angle).toBeLessThan((1 * Math.PI) / 180)
    expect(Math.hypot(vx, vy)).toBeLessThan(Math.hypot(sx, sy))
  })

  it('places the Sun on the 0° point at the March equinox (sun/moon mode)', () => {
    const g = computeOrbits({ sign: 'leo', birthDate: '2000-03-20' })
    const [x, y] = g.first[0] // outer ring = Sun
    const deg = (Math.atan2(y, x) * 180) / Math.PI
    expect(Math.abs(deg)).toBeLessThan(1)
  })

  it('sinceBirth stays under the segment cap and needs an end date', () => {
    expect(() => computeOrbits({ sign: 'virgo', birthDate: '1940-09-01', duration: 'sinceBirth' })).toThrow()
    for (const sign of SIGN_IDS) {
      const g = computeOrbits({ sign, birthDate: '1940-01-01', duration: 'sinceBirth', endDate: '2026-12-20' })
      expect(g.thin.length + g.bold.length).toBeLessThanOrEqual(20_000)
      expect(g.spanDays).toBeGreaterThan(86 * 365 - 30)
    }
  })
})
