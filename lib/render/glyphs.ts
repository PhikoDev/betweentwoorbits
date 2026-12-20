import type { BodyId } from '../orbits/types'

export interface PathCtx {
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void
  stroke(): void
  fill(): void
}

type Draw = (c: PathCtx) => void
const TAU = Math.PI * 2

/**
 * Planet glyphs as strokes in a 24 × 24 box, so they print the same everywhere
 * (no font needs to carry the astrological symbols).
 */
const GLYPHS: Record<BodyId, Draw> = {
  sun: (c) => {
    c.beginPath(); c.arc(12, 12, 8, 0, TAU); c.stroke()
    c.beginPath(); c.arc(12, 12, 1.4, 0, TAU); c.fill()
  },
  moon: (c) => {
    // Crescent, horns to the left.
    c.beginPath()
    c.arc(12, 12, 8.5, -Math.PI / 2, Math.PI / 2)
    c.bezierCurveTo(17, 17, 17, 7, 12, 3.5)
    c.stroke()
  },
  mercury: (c) => {
    c.beginPath(); c.arc(12, 11, 4.2, 0, TAU); c.stroke()
    c.beginPath(); c.arc(12, 3.2, 3.6, 0.15, Math.PI - 0.15); c.stroke()
    c.beginPath(); c.moveTo(12, 15.2); c.lineTo(12, 22.5); c.moveTo(8.8, 19); c.lineTo(15.2, 19); c.stroke()
  },
  venus: (c) => {
    c.beginPath(); c.arc(12, 8.5, 5.5, 0, TAU); c.stroke()
    c.beginPath(); c.moveTo(12, 14); c.lineTo(12, 22.5); c.moveTo(8.3, 18.5); c.lineTo(15.7, 18.5); c.stroke()
  },
  mars: (c) => {
    c.beginPath(); c.arc(10, 14, 5.5, 0, TAU); c.stroke()
    c.beginPath(); c.moveTo(13.9, 10.1); c.lineTo(20, 4); c.moveTo(14.2, 4); c.lineTo(20, 4); c.lineTo(20, 9.8); c.stroke()
  },
  jupiter: (c) => {
    c.beginPath()
    c.moveTo(5.5, 7.5)
    c.bezierCurveTo(5.5, 3, 12, 2.8, 11.6, 7.8)
    c.bezierCurveTo(11.3, 11.5, 7.5, 14.5, 5, 16.5)
    c.lineTo(19.5, 16.5)
    c.moveTo(15.5, 4); c.lineTo(15.5, 22)
    c.stroke()
  },
  saturn: (c) => {
    c.beginPath()
    c.moveTo(8, 2.5); c.lineTo(8, 17)
    c.moveTo(4.8, 6); c.lineTo(11.2, 6)
    c.moveTo(8, 12.5)
    c.bezierCurveTo(9.5, 9, 15.5, 9, 15.5, 13)
    c.bezierCurveTo(15.5, 16.2, 12.3, 17.2, 12.3, 19.6)
    c.bezierCurveTo(12.3, 21.6, 14.3, 22.2, 16.3, 21)
    c.stroke()
  },
}

/** Draws the glyph centred on (cx, cy), `size` px tall, in the current stroke/fill style. */
export function drawGlyph(
  ctx: PathCtx & { save(): void; restore(): void; translate(x: number, y: number): void; scale(x: number, y: number): void; lineWidth: number; lineCap: string; lineJoin: string },
  body: BodyId, cx: number, cy: number, size: number,
): void {
  const k = size / 24
  ctx.save()
  ctx.translate(cx - 12 * k, cy - 12 * k)
  ctx.scale(k, k)
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  GLYPHS[body](ctx)
  ctx.restore()
}
