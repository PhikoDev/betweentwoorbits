import { describe, expect, it } from 'vitest'
import { RING_INNER, RING_OUTER, SIGNS, computeOrbits, utDays } from '../lib/orbits'
import { helio } from '../lib/orbits/ephemeris'
import { revealCopy } from '../lib/reveal/copy'
import { dateLine } from '../lib/render/print'
import { toSVG } from '../lib/render/svg'

const couple = (a: string, b: string, extra: object = {}) =>
  computeOrbits({ sign: 'libra', birthDate: a, partner: { birthDate: b }, ...extra })

describe('couple geometry', () => {
  // Libra (Venus) and Aries (Mars).
  const g = couple('1990-10-05', '1988-04-02')

  it('starts with each planet where it stood on its own birthday', () => {
    expect(g.mode).toBe('couple')
    expect(g.first).toEqual([helio('venus', utDays('1990-10-05')), helio('mars', utDays('1988-04-02'))])
    expect(g.couple).toEqual({
      a: { sign: 'libra', body: 'venus', birthDate: '1990-10-05' },
      b: { sign: 'aries', body: 'mars', birthDate: '1988-04-02' },
    })
    expect(g.names).toEqual(['Venus', 'Mars'])
  })

  it('moves both forward by the same days, for the slower cycle', () => {
    const i = 100
    const t = g.thinT[i]!
    expect(g.thin[i]).toEqual([helio('venus', utDays('1990-10-05') + t), helio('mars', utDays('1988-04-02') + t)])
    const span = Math.max(SIGNS.libra.cycleYears, SIGNS.aries.cycleYears) * 365.25
    expect(g.spanDays).toBeLessThanOrEqual(span)
    expect(g.spanDays).toBeGreaterThan(span - 2 * g.stepDays)
    expect(g.thin.length).toBeGreaterThan(1000)
    expect(g.thin.length).toBeLessThanOrEqual(2000)
    expect(g.bold).toHaveLength(0)
  })

  it('is deterministic', () => {
    expect(toSVG(couple('1990-10-05', '1988-04-02'))).toBe(toSVG(g))
  })

  it('puts the Sun and Moon on their rings at their real directions', () => {
    const sm = computeOrbits({ sign: 'leo', birthDate: '1985-08-01', partner: { birthDate: '1987-07-01' } })
    expect(sm.couple!.b.body).toBe('moon')
    for (const [s, m] of sm.thin.slice(0, 50)) {
      expect(Math.hypot(...s)).toBeCloseTo(RING_OUTER, 9)
      expect(Math.hypot(...m)).toBeCloseTo(RING_INNER, 9)
    }
  })

  it('keeps Saturn pairs inside the segment budget', () => {
    const s = computeOrbits({ sign: 'capricorn', birthDate: '1960-01-01', partner: { birthDate: '1961-01-01' } })
    expect(s.thin.length).toBeLessThanOrEqual(2000)
    expect(s.stepDays).toBeGreaterThanOrEqual(1)
  })
})

describe('couple copy', () => {
  it('names both people and both planets', () => {
    const c = revealCopy(couple('1990-10-05', '1988-04-02'), 'Phil', 'Anna')
    expect(c.prelude).toBe('5 October 1990 and 2 April 1988. Phil and Anna, this is where Venus and Mars stood on the days you were born.')
    expect(c.signature).toBe('Drawn by Venus and Mars, for Phil and Anna.')
    expect(c.labels).toEqual(['Venus, Phil', 'Mars, Anna'])
    expect(c.caption.startsWith('Venus and Mars, ')).toBe(true)
  })

  it('works without names and for the same planet', () => {
    const c = revealCopy(couple('1990-10-05', '1992-10-10'))
    expect(c.prelude).toBe('5 October 1990 and 10 October 1992. This is where Venus stood on each of your birthdays.')
    expect(c.signature).toBe('Drawn by Venus and Venus, for you two.')
  })

  it('prints both dates and the extra line', () => {
    expect(dateLine(couple('1990-10-05', '1988-04-02'), { place: 'Zürich, since 2015', time: '14:30' }))
      .toBe('5 October 1990 and 2 April 1988, Zürich, since 2015')
  })
})
