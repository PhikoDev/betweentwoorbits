import type { OrbitGeometry, Point } from '../orbits/types'
import { scaleWidth, type Theme } from '../themes'

/** The calls the drawer makes. Browser and @napi-rs/canvas contexts both fit. */
export interface LineCtx {
  strokeStyle: unknown
  lineWidth: number
  globalAlpha: number
  lineCap: string
  lineJoin: string
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  stroke(): void
}

/**
 * Draws the lines of a drawing a few at a time, in time order, onto two layers of `side` px:
 * thin lines (alpha per segment, so crossings build up) and the bold path (opaque; show that
 * layer at theme.boldAlpha so its joins stay clean). Call `advance` with a growing day offset.
 */
export function createLineDrawer(geom: OrbitGeometry, side: number, theme: Theme) {
  const { r } = geom.bounds
  const half = side / 2
  const L = ([x, y]: Point): Point => [half + (x / r) * half, half - (y / r) * half]
  let iThin = 0
  let iBold = 0

  return {
    /** Maps ecliptic coordinates into the square. */
    project: L,
    reset() {
      iThin = 0
      iBold = 0
    },
    get done() {
      return iThin >= geom.thin.length && iBold >= geom.bold.length
    },
    advance(thin: LineCtx, bold: LineCtx, day: number) {
      thin.strokeStyle = theme.line
      thin.globalAlpha = theme.thinAlpha
      thin.lineWidth = scaleWidth(theme.thinWidth, side)
      thin.lineCap = 'butt'
      while (iThin < geom.thin.length && geom.thinT[iThin]! <= day) {
        const [a, b] = geom.thin[iThin++]!
        const [x1, y1] = L(a), [x2, y2] = L(b)
        thin.beginPath()
        thin.moveTo(x1, y1)
        thin.lineTo(x2, y2)
        thin.stroke()
      }
      if (iBold < geom.bold.length && geom.boldT[iBold]! <= day) {
        bold.strokeStyle = theme.line
        bold.globalAlpha = 1
        bold.lineWidth = scaleWidth(theme.boldWidth, side)
        bold.lineCap = 'round'
        bold.lineJoin = 'round'
        bold.beginPath()
        const [sx, sy] = L(geom.bold[iBold]![0])
        bold.moveTo(sx, sy)
        while (iBold < geom.bold.length && geom.boldT[iBold]! <= day) {
          const [x, y] = L(geom.bold[iBold++]![1])
          bold.lineTo(x, y)
        }
        bold.stroke()
      }
    },
  }
}
