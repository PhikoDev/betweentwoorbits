import type { OrbitGeometry, Point } from '../orbits/types'

/** Maps ecliptic coordinates into a square of `size` px. Ecliptic north is up (y flipped). */
export function projector(geom: OrbitGeometry, size: number): (p: Point) => Point {
  const { cx, cy, r } = geom.bounds
  const h = size / 2
  return ([x, y]) => [h + ((x - cx) / r) * h, h - ((y - cy) / r) * h]
}
