import { describe, expect, it } from 'vitest'
import { computeOrbits } from '../lib/orbits'
import { birthdaysWithin, longDate, monthYearAt, ordinal, revealCopy } from '../lib/reveal/copy'
import { createScene, type RevealCtx } from '../lib/reveal/scene'

/** A canvas stand-in that records nothing: enough to run the timeline. */
function nullCtx(): RevealCtx {
  const noop = () => {}
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, lineCap: '', lineJoin: '', font: '', textAlign: '', textBaseline: '',
    save: noop, restore: noop, clearRect: noop, fillRect: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, rect: noop, clip: noop, stroke: noop, fill: noop, fillText: noop, drawImage: noop,
    measureText: (s: string) => ({ width: s.length * 10 }),
  }
}

describe('reveal copy', () => {
  it('formats dates without locale', () => {
    expect(longDate('1992-06-14')).toBe('14 June 1992')
    expect(monthYearAt('1992-06-14', 365)).toBe('June 1993')
    expect(ordinal(1)).toBe('1st')
    expect(ordinal(12)).toBe('12th')
    expect(ordinal(22)).toBe('22nd')
  })

  it('marks 29 February birthdays on 28 February in common years', () => {
    const b = birthdaysWithin('2000-02-29', 3 * 366)
    expect(b.map((x) => x.n)).toEqual([1, 2, 3])
    expect(b[0]!.day).toBe(365) // 28 Feb 2001
  })

  it('names the pair per mode and keeps the name optional', () => {
    const day = revealCopy(computeOrbits({ sign: 'libra', birthDate: '1992-10-01' }), 'Phil')
    expect(day.prelude).toBe('1 October 1992. Phil, this is where Venus and Earth stood the day you were born.')
    expect(day.signature).toBe('Drawn by Venus and Earth, for Phil.')
    expect(day.caption).toBe('Venus and Earth, 8 years, from 1 October 1992')
    // Taurus shares Venus with Libra and is drawn the same way.
    const taurus = revealCopy(computeOrbits({ sign: 'taurus', birthDate: '1992-05-01' }))
    expect(taurus.prelude).toBe('1 May 1992. This is where Venus and Earth stood the day you were born.')
    expect(taurus.signature).toBe('Drawn by Venus and Earth, for you.')
    const leo = revealCopy(computeOrbits({ sign: 'leo', birthDate: '1992-08-01' }))
    expect(leo.signature).toBe('Drawn by the Sun and the Moon, for you.')
  })
})

describe('reveal scene', () => {
  const geom = computeOrbits({ sign: 'libra', birthDate: '1992-10-01' })
  const make = () => createScene({
    geom, width: 1080, height: 1920, fontPx: 40, name: 'Phil',
    createLayer: () => ({ canvas: {}, ctx: nullCtx() }),
  })

  it('runs prelude, drawing and ending in order', () => {
    const scene = make()
    expect(scene.duration).toBeGreaterThan(20)
    expect(scene.duration).toBeLessThan(32)
    expect(scene.preludeStill).toBeLessThan(scene.duration)
    const ts = scene.events.map((e) => e.t)
    expect(ts).toEqual([...ts].sort((a, b) => a - b))
    expect(scene.events[0]!.kind).toBe('line')
    expect(scene.events.at(-1)!.kind).toBe('end')
    // 8 years: 7 full Earth years inside the span, 12 Venus orbits.
    expect(scene.events.filter((e) => e.kind === 'body')).toHaveLength(12)
  })

  it('can render forwards, backwards and at the end', () => {
    const scene = make()
    const ctx = nullCtx()
    for (const t of [0, 2, 5, 10, 25, 3, scene.duration]) expect(() => scene.render(ctx, t)).not.toThrow()
  })
})

describe('print layout', async () => {
  const { dateLine, cmToPx } = await import('../lib/render/print')
  const { formatPrice } = await import('../config/products')
  it('joins the optional text and sizes 40 × 50 cm at 300 dpi', () => {
    const g = computeOrbits({ sign: 'gemini', birthDate: '1992-06-14' })
    expect(dateLine(g, {})).toBe('14 June 1992')
    expect(dateLine(g, { time: ' 14:30 ', place: 'Zürich' })).toBe('14 June 1992, 14:30, Zürich')
    expect([cmToPx(40), cmToPx(50)]).toEqual([4724, 5906])
    expect(formatPrice(1900)).toMatch(/CHF.19\.00/)
  })
})
