import { describe, expect, it } from 'vitest'
import { SIGNS, SIGN_IDS, computeOrbits, signFromDate, parseDate, utDays } from '../lib/orbits'
import { toSVG } from '../lib/render/svg'

describe('signFromDate', () => {
  // Every boundary in SPEC §2: last day of one sign, first day of the next.
  const boundaries: [string, string, string][] = [
    ['03-20', 'pisces', 'aries'], ['04-19', 'aries', 'taurus'], ['05-20', 'taurus', 'gemini'],
    ['06-20', 'gemini', 'cancer'], ['07-22', 'cancer', 'leo'], ['08-22', 'leo', 'virgo'],
    ['09-22', 'virgo', 'libra'], ['10-22', 'libra', 'scorpio'], ['11-21', 'scorpio', 'sagittarius'],
    ['12-21', 'sagittarius', 'capricorn'], ['01-19', 'capricorn', 'aquarius'], ['02-18', 'aquarius', 'pisces'],
  ]
  for (const [last, before, after] of boundaries) {
    it(`${last} is ${before}, the next day is ${after}`, () => {
      const d = new Date(`2001-${last}T12:00:00Z`)
      d.setUTCDate(d.getUTCDate() + 1)
      expect(signFromDate(`2001-${last}`)).toBe(before)
      expect(signFromDate(d.toISOString().slice(0, 10))).toBe(after)
    })
  }

  it('handles the year wrap and leap day', () => {
    expect(signFromDate('1999-12-31')).toBe('capricorn')
    expect(signFromDate('2000-01-01')).toBe('capricorn')
    expect(signFromDate('2000-02-29')).toBe('pisces')
  })

  it('covers every day of a leap year exactly once', () => {
    const counts: Record<string, number> = {}
    for (let d = new Date(Date.UTC(2000, 0, 1)); d.getUTCFullYear() === 2000; d.setUTCDate(d.getUTCDate() + 1)) {
      const s = signFromDate(d.toISOString().slice(0, 10))
      counts[s] = (counts[s] ?? 0) + 1
    }
    expect(Object.keys(counts).sort()).toEqual([...SIGN_IDS].sort())
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(366)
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
      if (info.mode === 'night') {
        expect(g.bold.length).toBe(n - 1)
        expect(g.thin.length).toBe(Math.ceil(n / Math.max(1, Math.floor(6 / info.stepDays))))
      } else {
        expect(g.thin.length).toBe(n)
        expect(g.bold.length).toBe(0)
      }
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
