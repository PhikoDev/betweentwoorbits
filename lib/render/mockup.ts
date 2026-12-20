/**
 * Wall mock-ups for the product picker: a quiet room drawn in code, with the person's own
 * print placed in it. No stock photos, so it always shows their drawing, in their colours.
 */

export interface MockupCtx {
  fillStyle: unknown
  strokeStyle: unknown
  lineWidth: number
  globalAlpha: number
  shadowBlur: number
  shadowColor: string
  shadowOffsetX: number
  shadowOffsetY: number
  save(): void
  restore(): void
  fillRect(x: number, y: number, w: number, h: number): void
  strokeRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void
  arc(x: number, y: number, r: number, a0: number, a1: number): void
  stroke(): void
  fill(): void
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): { addColorStop(o: number, c: string): void }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  drawImage(image: any, dx: number, dy: number, dw: number, dh: number): void
}

export interface MockupOptions {
  kind: 'print' | 'framed'
  /** Frame colour (framed only). */
  frame?: string
}

const WALL_TOP = '#f1eef6'
const WALL_BOTTOM = '#e7e2ee'
const LINE = 'rgba(75, 58, 120, 0.55)'

/** Draws the room and the print. `art` is the 4:5 print image; the canvas should be about 4:3. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function drawMockup(ctx: MockupCtx, art: any, W: number, H: number, o: MockupOptions): void {
  const u = W / 100 // one unit = 1% of the width

  // Wall with soft light from the upper left.
  const wall = ctx.createLinearGradient(0, 0, W * 0.35, H)
  wall.addColorStop(0, WALL_TOP)
  wall.addColorStop(1, WALL_BOTTOM)
  ctx.globalAlpha = 1
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, W, H)

  // Sideboard: a long low shelf, drawn as a fine line with a soft shadow below.
  const shelfY = H * 0.8
  ctx.save()
  ctx.fillStyle = '#efebf3'
  ctx.shadowColor = 'rgba(58, 47, 92, 0.16)'
  ctx.shadowBlur = u * 2.5
  ctx.shadowOffsetY = u * 0.8
  ctx.fillRect(W * 0.14, shelfY, W * 0.72, u * 2.2)
  ctx.restore()
  ctx.strokeStyle = LINE
  ctx.lineWidth = Math.max(1, u * 0.12)
  ctx.strokeRect(W * 0.14, shelfY, W * 0.72, u * 2.2)

  // A vase with one stem, in the same line.
  const vx = W * 0.77, vy = shelfY
  ctx.beginPath()
  ctx.moveTo(vx - u * 1.6, vy)
  ctx.bezierCurveTo(vx - u * 3.4, vy - u * 3, vx - u * 1.8, vy - u * 6, vx - u * 0.8, vy - u * 7)
  ctx.lineTo(vx + u * 0.8, vy - u * 7)
  ctx.bezierCurveTo(vx + u * 1.8, vy - u * 6, vx + u * 3.4, vy - u * 3, vx + u * 1.6, vy)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(vx, vy - u * 7)
  ctx.bezierCurveTo(vx - u * 0.5, vy - u * 13, vx + u * 2.5, vy - u * 17, vx + u * 4.5, vy - u * 21)
  ctx.stroke()
  for (const [dx, dy, r] of [[2.2, -15.5, 1.1], [3.4, -18.6, 0.9], [0.6, -12, 0.8]] as const) {
    ctx.beginPath()
    ctx.arc(vx + u * dx, vy + u * dy, u * r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // The print, centred above the shelf.
  const outerH = H * 0.6
  const framed = o.kind === 'framed'
  const frameW = framed ? u * 1.3 : 0
  const mount = framed ? u * 3.2 : 0
  const outerW = outerH * 0.8 + (2 * frameW + 2 * mount) * 0.2 // keeps the art at 4:5 inside
  const x = W / 2 - outerW / 2
  const y = shelfY - outerH // leaning on the shelf

  ctx.save()
  ctx.shadowColor = 'rgba(40, 30, 70, 0.22)'
  ctx.shadowBlur = u * (framed ? 3 : 1.6)
  ctx.shadowOffsetX = u * (framed ? 0.6 : 0.3)
  ctx.shadowOffsetY = u * (framed ? 1.4 : 0.6)
  ctx.fillStyle = framed ? (o.frame ?? '#24212a') : '#fbfaf8'
  ctx.fillRect(x, y, outerW, outerH)
  ctx.restore()

  if (framed) {
    // Mount, with a thin bevel line around the window.
    ctx.fillStyle = '#fbfaf7'
    ctx.fillRect(x + frameW, y + frameW, outerW - 2 * frameW, outerH - 2 * frameW)
    // Inner edge of the frame catches the light.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.lineWidth = Math.max(1, u * 0.1)
    ctx.strokeRect(x + frameW * 0.5, y + frameW * 0.5, outerW - frameW, outerH - frameW)
  }
  const ax = x + frameW + mount, ay = y + frameW + mount
  const aw = outerW - 2 * (frameW + mount), ah = outerH - 2 * (frameW + mount)
  ctx.drawImage(art, ax, ay, aw, ah)
  if (framed) {
    ctx.strokeStyle = 'rgba(58, 47, 92, 0.18)'
    ctx.lineWidth = Math.max(1, u * 0.08)
    ctx.strokeRect(ax, ay, aw, ah)
    // Faint reflection on the glazing.
    const glare = ctx.createLinearGradient(x, y, x + outerW, y + outerH)
    glare.addColorStop(0, 'rgba(255,255,255,0.10)')
    glare.addColorStop(0.45, 'rgba(255,255,255,0)')
    ctx.fillStyle = glare
    ctx.fillRect(x + frameW, y + frameW, outerW - 2 * frameW, outerH - 2 * frameW)
  }
}
