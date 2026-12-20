import type { OrbitGeometry } from '../orbits/types'
import { THEMES, scaleWidth, type Theme } from '../themes'
import { projector } from './project'

/** The subset of CanvasRenderingContext2D we use: works in the browser and with @napi-rs/canvas. */
export interface Ctx2D {
  fillStyle: unknown
  strokeStyle: unknown
  lineWidth: number
  globalAlpha: number
  lineCap: string
  lineJoin: string
  fillRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  stroke(): void
}

export interface DrawOptions {
  size: number
  theme?: Theme
  background?: boolean
  /** Fraction of the drawing to show, 0..1 (thin and bold advance together, by time). */
  progress?: number
  /** Draw the gold "your line" on top. */
  showFirst?: boolean
}

/** Draws a finished (or partial) frame. The animation calls this incrementally later. */
export function drawFrame(ctx: Ctx2D, geom: OrbitGeometry, opts: DrawOptions): void {
  const { size } = opts
  const theme = opts.theme ?? THEMES.lavender
  const progress = opts.progress ?? 1
  const P = projector(geom, size)
  const tMax = geom.spanDays * progress

  if (opts.background !== false) {
    ctx.globalAlpha = 1
    ctx.fillStyle = theme.background
    ctx.fillRect(0, 0, size, size)
  }

  ctx.strokeStyle = theme.line
  ctx.lineCap = 'butt'
  ctx.lineWidth = scaleWidth(theme.thinWidth, size)
  ctx.globalAlpha = theme.thinAlpha
  for (let i = 0; i < geom.thin.length && geom.thinT[i]! <= tMax; i++) {
    const [a, b] = geom.thin[i]!
    const [x1, y1] = P(a), [x2, y2] = P(b)
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  if (geom.bold.length && geom.boldT[0]! <= tMax) {
    ctx.lineWidth = scaleWidth(theme.boldWidth, size)
    ctx.globalAlpha = theme.boldAlpha
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    const [sx, sy] = P(geom.bold[0]![0])
    ctx.moveTo(sx, sy)
    for (let i = 0; i < geom.bold.length && geom.boldT[i]! <= tMax; i++) {
      const [x, y] = P(geom.bold[i]![1])
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  if (opts.showFirst !== false) {
    ctx.strokeStyle = theme.gold
    ctx.globalAlpha = theme.firstAlpha
    ctx.lineWidth = scaleWidth(theme.firstWidth, size)
    ctx.lineCap = 'round'
    const [x1, y1] = P(geom.first[0]), [x2, y2] = P(geom.first[1])
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}
