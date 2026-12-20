import type { OrbitGeometry, Segment } from '../orbits/types'
import { THEMES, scaleWidth, type Theme } from '../themes'
import { projector } from './project'

const f = (n: number) => {
  const s = n.toFixed(2)
  return s === '-0.00' ? '0.00' : s
}

export interface SvgOptions {
  size?: number
  theme?: Theme
  background?: boolean
}

/** Deterministic SVG: same geometry gives a byte-identical string. */
export function toSVG(geom: OrbitGeometry, opts: SvgOptions = {}): string {
  const size = opts.size ?? 900
  const theme = opts.theme ?? THEMES.lavender
  const P = projector(geom, size)
  const seg = ([a, b]: Segment) => {
    const [x1, y1] = P(a), [x2, y2] = P(b)
    return `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}"/>`
  }

  const out: string[] = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`)
  if (opts.background !== false) out.push(`<rect width="${size}" height="${size}" fill="${theme.background}"/>`)

  // stroke-opacity on each child (not group opacity) so crossings build up density.
  out.push(`<g fill="none" stroke="${theme.line}" stroke-opacity="${theme.thinAlpha}" stroke-width="${f(scaleWidth(theme.thinWidth, size))}">`)
  for (const s of geom.thin) out.push(seg(s))
  out.push('</g>')

  if (geom.bold.length) {
    const pts = [geom.bold[0]![0], ...geom.bold.map((s) => s[1])].map(P)
    const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')
    out.push(`<path d="${d}" fill="none" stroke="${theme.line}" stroke-opacity="${theme.boldAlpha}" stroke-width="${f(scaleWidth(theme.boldWidth, size))}" stroke-linejoin="round" stroke-linecap="round"/>`)
  }

  const [x1, y1] = P(geom.first[0]), [x2, y2] = P(geom.first[1])
  out.push(`<path id="your-line" d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="${theme.gold}" stroke-opacity="${theme.firstAlpha}" stroke-width="${f(scaleWidth(theme.firstWidth, size))}" stroke-linecap="round"/>`)
  out.push('</svg>')
  return out.join('\n') + '\n'
}
