/**
 * The print layout (SPEC §4): drawing in the upper 75%, then name, date with optional time
 * and place, the sign with its planet's glyph, and one caption line. Pure: the browser
 * preview, the PNG and the vector PDF all draw through this.
 */
import type { OrbitGeometry } from '../orbits/types'
import { longDate, revealCopy, signName } from '../reveal/copy'
import { FONT_DISPLAY, FONT_DISPLAY_ITALIC, FONT_UI, THEMES, type Theme } from '../themes'
import { drawFrame, type Ctx2D } from './canvas'
import { drawGlyph, type PathCtx } from './glyphs'

export interface PrintCtx extends Ctx2D, PathCtx {
  font: string
  textAlign: string
  textBaseline: string
  save(): void
  restore(): void
  translate(x: number, y: number): void
  scale(x: number, y: number): void
  fillText(text: string, x: number, y: number): void
  measureText(text: string): { width: number }
}

export interface PrintText {
  name?: string
  /** Free text, e.g. "14:30". */
  time?: string
  /** Free text, e.g. "Zürich" or coordinates. */
  place?: string
}

/** Print sizes: width × height in cm, all 4:5. */
export const PRINT_FORMATS = {
  '40x50': { wCm: 40, hCm: 50 },
} as const

export const DPI = 300
export const cmToPx = (cm: number, dpi = DPI) => Math.round((cm / 2.54) * dpi)
export const cmToPt = (cm: number) => (cm / 2.54) * 72

export function dateLine(geom: OrbitGeometry, text: PrintText): string {
  return [longDate(geom.birthDate), text.time?.trim(), text.place?.trim()].filter(Boolean).join(', ')
}

export function drawPrint(ctx: PrintCtx, geom: OrbitGeometry, W: number, H: number, text: PrintText = {}, theme: Theme = THEMES.lavender): void {
  ctx.globalAlpha = 1
  ctx.fillStyle = theme.background
  ctx.fillRect(0, 0, W, H)

  const side = W * 0.8
  const ox = (W - side) / 2
  const oy = H * 0.075
  ctx.save()
  ctx.translate(ox, oy)
  drawFrame(ctx, geom, { size: side, theme, background: false })
  ctx.restore()

  const name = text.name?.trim()
  const center = W / 2
  let y = oy + side + H * (name ? 0.06 : 0.055)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.globalAlpha = 1

  if (name) {
    ctx.fillStyle = theme.text
    ctx.font = `400 ${W * 0.048}px ${FONT_DISPLAY}`
    ctx.fillText(name, center, y)
    y += W * 0.052
  }

  ctx.fillStyle = theme.text
  ctx.font = `italic 400 ${W * 0.026}px ${FONT_DISPLAY_ITALIC}`
  ctx.fillText(dateLine(geom, text), center, y)
  y += W * 0.058

  // Glyph and sign name, centred as one group.
  const label = signName(geom.sign)
  const g = W * 0.03
  ctx.font = `400 ${W * 0.02}px ${FONT_UI}`
  const gap = W * 0.012
  const total = g + gap + ctx.measureText(label).width
  const left = center - total / 2
  ctx.strokeStyle = theme.text
  ctx.fillStyle = theme.text
  drawGlyph(ctx, geom.body, left + g / 2, y - g * 0.36, g)
  ctx.textAlign = 'left'
  ctx.fillText(label, left + g + gap, y)
  y += W * 0.042

  ctx.textAlign = 'center'
  ctx.fillStyle = theme.muted
  ctx.font = `400 ${W * 0.0165}px ${FONT_UI}`
  ctx.fillText(revealCopy(geom).caption, center, y)
}
