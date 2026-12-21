/**
 * Node only: the 1200 × 630 image shown when a drawing's link is shared
 * (WhatsApp, iMessage, Slack, social sites). Text on the left, the finished drawing on the right.
 */
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas'
import type { OrbitGeometry } from '../orbits/types'
import type { ShareText } from '../reveal/share'
import { FONT_DISPLAY, FONT_DISPLAY_ITALIC, FONT_UI, type Theme } from '../themes'
import { drawFrame, type Ctx2D } from './canvas'
import { registerFonts } from './fonts'

export const SHARE_CARD = { width: 1200, height: 630 } as const

/** Splits `text` into lines no wider than `max` in the current font. */
function wrap(ctx: SKRSContext2D, text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > max) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

export function renderShareCard(geom: OrbitGeometry, text: ShareText, theme: Theme): Buffer {
  registerFonts()
  const { width: W, height: H } = SHARE_CARD
  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = theme.background
  ctx.fillRect(0, 0, W, H)

  // The drawing: a square on the right, drawn at twice the size and scaled down for clean hairlines.
  const side = 560
  const art = createCanvas(side * 2, side * 2)
  drawFrame(art.getContext('2d') as unknown as Ctx2D, geom, { size: side * 2, theme, background: false })
  ctx.drawImage(art, W - side - 45, (H - side) / 2, side, side)

  // Text column, vertically centred as one block. Each line: [text, font, colour, line height].
  const x = 80
  const maxW = 470
  type Line = [string, string, string, number]
  const lines: (Line | number)[] = []
  const add = (t: string, font: string, color: string, lh: number) => {
    ctx.font = font
    for (const l of wrap(ctx, t, maxW)) lines.push([l, font, color, lh])
  }
  add(text.title, `400 64px ${FONT_DISPLAY}`, theme.text, 72)
  if (text.forLine) { lines.push(10); add(text.forLine, `italic 300 34px ${FONT_DISPLAY_ITALIC}`, theme.line, 46) }
  lines.push(22)
  add(text.dateLine, `400 23px ${FONT_UI}`, theme.muted, 33)

  const blockH = lines.reduce<number>((h, l) => h + (typeof l === 'number' ? l : l[3]), 0)
  let y = (H - blockH) / 2 - 10
  ctx.textBaseline = 'top'
  for (const l of lines) {
    if (typeof l === 'number') { y += l; continue }
    const [t, font, color, lh] = l
    ctx.font = font
    ctx.fillStyle = color
    ctx.fillText(t, x, y)
    y += lh
  }

  // Wordmark, bottom left.
  ctx.fillStyle = theme.muted
  ctx.font = `italic 300 24px ${FONT_DISPLAY_ITALIC}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('between two orbits', x, H - 56)

  // JPEG keeps the file small enough for every chat app; at this quality the hairlines hold.
  return canvas.toBuffer('image/jpeg', 90)
}
