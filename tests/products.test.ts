import { describe, expect, it } from 'vitest'
import { FRAME_COLORS, PRODUCTS, SHIPPING_ZONES, SHIP_COUNTRIES, formatPrice, zoneFor } from '../config/products'

describe('products and shipping', () => {
  it('ships each country from exactly one zone', () => {
    expect(new Set(SHIP_COUNTRIES).size).toBe(SHIP_COUNTRIES.length)
    for (const c of SHIP_COUNTRIES) expect(c).toMatch(/^[A-Z]{2}$/)
    expect(zoneFor('CH')?.id).toBe('ch')
    expect(zoneFor('DE')?.id).toBe('eu')
    expect(zoneFor('BR')).toBeUndefined()
    for (const z of SHIPPING_ZONES) expect(z.days[0]).toBeLessThanOrEqual(z.days[1])
  })

  it('gives every print a print spec at 4:5, and frames real colours', () => {
    for (const p of Object.values(PRODUCTS)) {
      if (p.kind !== 'physical') continue
      expect(p.pod?.sku).toBeTruthy()
      const [w, h] = p.pod!.pixels
      expect(w / h).toBeCloseTo(0.8, 5)
      for (const c of p.frameColors ?? []) expect(FRAME_COLORS[c]).toBeDefined()
    }
  })

  it('formats prices in francs', () => {
    expect(formatPrice(11900 + 1200)).toMatch(/CHF.131\.00/)
  })
})
