/**
 * The personal reveal (SPEC §5) as one pure scene: give it a time in seconds and it paints
 * that frame. The browser plays it live and the video renderer steps through it frame by
 * frame, so the share video is exactly what the person watched. No DOM in here: canvases
 * come from the caller through `createLayer`.
 */
import type { OrbitGeometry, Point } from '../orbits/types'
import { FONT_DISPLAY, FONT_DISPLAY_ITALIC, FONT_UI, THEMES, scaleWidth, type Theme } from '../themes'
import { createLineDrawer } from '../render/incremental'
import { birthdaysWithin, monthYearAt, ordinal, revealCopy, type RevealCopy } from './copy'

/** The canvas API we need: satisfied by the browser's 2D context and by @napi-rs/canvas. */
export interface RevealCtx {
  fillStyle: unknown
  strokeStyle: unknown
  lineWidth: number
  globalAlpha: number
  lineCap: string
  lineJoin: string
  font: string
  textAlign: string
  textBaseline: string
  save(): void
  restore(): void
  clearRect(x: number, y: number, w: number, h: number): void
  fillRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  closePath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arc(x: number, y: number, r: number, a0: number, a1: number): void
  rect(x: number, y: number, w: number, h: number): void
  clip(): void
  stroke(): void
  fill(): void
  fillText(text: string, x: number, y: number): void
  measureText(text: string): { width: number }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  drawImage(image: any, dx: number, dy: number): void
}

export interface Layer {
  canvas: unknown
  ctx: RevealCtx
}

export interface SceneOptions {
  geom: OrbitGeometry
  /** Frame size in device pixels. */
  width: number
  height: number
  /** Base text size in device pixels (browser: CSS size × devicePixelRatio). */
  fontPx: number
  createLayer: (w: number, h: number) => Layer
  theme?: Theme
  name?: string
  /** Couples: the second person's name. */
  name2?: string
  /** Length of the drawing phase. SPEC: 15–20 s. */
  drawSeconds?: number
  /** sinceBirth drawings end on "today". */
  sinceBirth?: boolean
  /** Small brand line at the bottom (video). */
  wordmark?: boolean
  /** Device px kept clear at the top (for page controls). */
  insetTop?: number
}

export type SceneEvent = { t: number; kind: 'line' | 'earth' | 'body' | 'end' }

export interface Scene {
  duration: number
  /** When the drawing starts: a still at this time shows the prelude with "your line" (reduced motion). */
  preludeStill: number
  copy: RevealCopy
  events: SceneEvent[]
  render(ctx: RevealCtx, t: number): void
}

// Timeline, seconds.
const T_TEXT = 0.3
const TYPE_CPS = 34
const T_DOTS = 0.9
const T_LINE = 3.6
const LINE_DUR = 1.4
const T_DRAW = 5.4
const END_DUR = 4.8

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x) }
/** 0→1 between a and b, smoothed. */
const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a))

/** Slow, then faster, then slow: never fully stops at the ends. */
function ease(u: number): number {
  const x = clamp(u)
  return 0.55 * x + 0.45 * (x - Math.sin(2 * Math.PI * x) / (2 * Math.PI))
}

function inverseEase(p: number): number {
  let lo = 0, hi = 1
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (ease(mid) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

function lerp(a: Point, b: Point, f: number): Point {
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

function wrap(ctx: RevealCtx, text: string, maxW: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

export function createScene(opts: SceneOptions): Scene {
  const { geom, width: W, height: H, fontPx: em } = opts
  const theme = opts.theme ?? THEMES.lavender
  const D = opts.drawSeconds ?? 18
  const copy = revealCopy(geom, opts.name, opts.name2)
  const T_END = T_DRAW + D
  const duration = T_END + END_DUR

  // Layout: one square for the drawing, a text band above and below it.
  const top = opts.insetTop ?? 0
  const h = H - top
  const portrait = h > W * 1.2
  const side = Math.round(portrait ? Math.min(W * 0.9, h * 0.56) : Math.min(h * 0.66, W * 0.62))
  const cx = W / 2
  const cy = top + h * 0.47
  const ox = Math.round(cx - side / 2)
  const oy = Math.round(cy - side / 2)
  const topBand = { y: top, h: oy - top }
  const bottomEnd = opts.wordmark ? H - em * 2.6 : H
  const bottomBand = { y: oy + side, h: bottomEnd - (oy + side) }
  const maxTextW = Math.min(W * 0.86, em * 30)

  const drawer = createLineDrawer(geom, side, theme)
  /** Into frame coordinates. Ecliptic north up. */
  const S = (p: Point): Point => { const [x, y] = drawer.project(p); return [x + ox, y + oy] }

  // Day offset at scene time t (−1 before the drawing starts).
  const daysAt = (t: number) => (t < T_DRAW ? -1 : ease((t - T_DRAW) / D) * geom.spanDays + (t >= T_END ? 1e-6 : 0))
  const timeOfDay = (day: number) => T_DRAW + inverseEase(day / geom.spanDays) * D

  // Milestones: birthdays (thinned for long spans) and "today".
  const spanYears = geom.spanDays / 365.256
  const every = spanYears <= 16 ? 1 : spanYears <= 40 ? 5 : 10
  const milestones = birthdaysWithin(geom.birthDate, geom.spanDays)
    .filter(({ n }) => n % every === 0)
    .map(({ n, day }) => ({ t: timeOfDay(day), text: `your ${ordinal(n)} birthday${geom.couple ? 's' : ''}` }))
  if (opts.sinceBirth) milestones.push({ t: T_END - 0.2, text: 'today' })

  // Sound cues: each Earth year and each orbit of the other body.
  const events: SceneEvent[] = [{ t: T_LINE, kind: 'line' }]
  for (const [kind, period] of [['earth', geom.periods[0]], ['body', geom.periods[1]]] as const) {
    for (let k = 1; k * period <= geom.spanDays; k++) events.push({ t: timeOfDay(k * period), kind })
  }
  events.push({ t: T_END, kind: 'end' })
  events.sort((a, b) => a.t - b.t)

  // Faint orbit outlines: one revolution of each body from the track (real ellipses).
  const outline = (pts: Point[], period: number) => {
    const out: Point[] = []
    for (let i = 0; i < pts.length && geom.track.t[i]! <= period + 1e-9; i++) out.push(pts[i]!)
    return out
  }
  const outlines: Point[][] = geom.mode === 'night'
    ? [outline(geom.track.a, geom.periods[0])]
    : [outline(geom.track.a, geom.periods[0]), outline(geom.track.b, geom.periods[1])]

  // Incremental line layers.
  const thinLayer = opts.createLayer(side, side)
  const boldLayer = opts.createLayer(side, side)
  let lastT = -Infinity

  function resetLayers() {
    thinLayer.ctx.clearRect(0, 0, side, side)
    boldLayer.ctx.clearRect(0, 0, side, side)
    drawer.reset()
  }

  function trackAt(day: number): [Point, Point] {
    const { t, a, b } = geom.track
    if (day <= 0) return [a[0]!, b[0]!]
    const step = t[1]! - t[0]!
    const i = Math.min(t.length - 2, Math.floor(day / step))
    const f = clamp((day - t[i]!) / step)
    return [lerp(a[i]!, a[i + 1]!, f), lerp(b[i]!, b[i + 1]!, f)]
  }

  function dot(ctx: RevealCtx, [x, y]: Point, alpha: number, hollow = false) {
    if (alpha <= 0) return
    const rr = Math.max(2, side * 0.0065)
    ctx.fillStyle = theme.line
    for (const [k, a] of [[4.2, 0.06], [2.6, 0.12], [1.7, 0.22]] as const) {
      ctx.globalAlpha = a * alpha
      ctx.beginPath()
      ctx.arc(x, y, rr * k, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, rr, 0, Math.PI * 2)
    if (hollow) {
      ctx.strokeStyle = theme.line
      ctx.lineWidth = Math.max(1, rr * 0.4)
      ctx.stroke()
    } else ctx.fill()
  }

  function label(ctx: RevealCtx, text: string, [x, y]: Point, alpha: number) {
    if (alpha <= 0) return
    ctx.globalAlpha = alpha
    ctx.fillStyle = theme.muted
    ctx.font = `400 ${em * 0.78}px ${FONT_UI}`
    const right = x > cx
    ctx.textAlign = right ? 'right' : 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x + (right ? -1 : 1) * em * 0.9, y - em * 0.9)
  }

  /** Centred lines in a band; `reveal` 0..1 wipes them in left to right like handwriting. */
  function textBlock(ctx: RevealCtx, lines: { text: string; font: string; color: string; size: number }[], band: { y: number; h: number }, alpha: number, reveal = 1) {
    if (alpha <= 0 || reveal <= 0) return
    const gap = 0.45
    const total = lines.reduce((s, l, i) => s + l.size * (i ? 1 + gap : 1), 0)
    let y = band.y + (band.h - total) / 2
    ctx.save()
    if (reveal < 1) {
      let maxW = 0
      for (const l of lines) { ctx.font = l.font; maxW = Math.max(maxW, ctx.measureText(l.text).width) }
      ctx.beginPath()
      ctx.rect(cx - maxW / 2 - em, band.y, (maxW + 2 * em) * reveal, band.h)
      ctx.clip()
    }
    ctx.globalAlpha = alpha
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    lines.forEach((l, i) => {
      if (i) y += l.size * gap
      ctx.font = l.font
      ctx.fillStyle = l.color
      ctx.fillText(l.text, cx, y)
      y += l.size
    })
    ctx.restore()
  }

  function typed(ctx: RevealCtx, t: number, alpha: number) {
    if (alpha <= 0) return
    const size = em * 1.3
    ctx.font = `italic 400 ${size}px ${FONT_DISPLAY_ITALIC}`
    const lines = wrap(ctx, copy.prelude, maxTextW)
    let chars = Math.floor((t - T_TEXT) * TYPE_CPS)
    if (chars <= 0) return
    const lineH = size * 1.32
    let y = topBand.y + (topBand.h - lines.length * lineH) / 2
    ctx.globalAlpha = alpha
    ctx.fillStyle = theme.text
    ctx.textBaseline = 'top'
    for (const line of lines) {
      if (chars <= 0) break
      // Lay the line out at full width so it does not shift while typing.
      const full = ctx.measureText(line).width
      ctx.textAlign = 'left'
      ctx.fillText(line.slice(0, chars), cx - full / 2, y)
      chars -= line.length + 1
      y += lineH
    }
  }

  function render(ctx: RevealCtx, t: number) {
    if (t < lastT) resetLayers()
    lastT = t

    ctx.globalAlpha = 1
    ctx.fillStyle = theme.background
    ctx.fillRect(0, 0, W, H)

    const day = daysAt(t)
    if (day >= 0) drawer.advance(thinLayer.ctx, boldLayer.ctx, day)
    ctx.globalAlpha = 1
    ctx.drawImage(thinLayer.canvas, ox, oy)
    if (geom.bold.length) {
      ctx.globalAlpha = theme.boldAlpha
      ctx.drawImage(boldLayer.canvas, ox, oy)
    }

    const endFade = 1 - ramp(t, T_END, T_END + 0.8)

    // Orbit outlines.
    const orbitAlpha = 0.2 * ramp(t, 0.6, 2.0) * endFade
    if (orbitAlpha > 0) {
      ctx.globalAlpha = orbitAlpha
      ctx.strokeStyle = theme.line
      ctx.lineWidth = Math.max(1, scaleWidth(0.8, side))
      ctx.lineJoin = 'round'
      for (const pts of outlines) {
        if (pts.length < 2) continue
        ctx.beginPath()
        pts.forEach((p, i) => { const [x, y] = S(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) })
        ctx.closePath()
        ctx.stroke()
      }
    }

    // Your line: drawn slowly, then always on top; one glow at the end.
    if (t >= T_LINE) {
      const [a, b] = [S(geom.first[0]), S(geom.first[1])]
      const grow = smooth((t - T_LINE) / LINE_DUR)
      const end = lerp(a, b, grow)
      const w = scaleWidth(theme.firstWidth, side)
      const glow = Math.sin(Math.PI * clamp((t - T_END - 0.4) / 1.6))
      ctx.strokeStyle = theme.gold
      ctx.lineCap = 'round'
      const passes: [number, number][] = [[w, theme.firstAlpha]]
      if (glow > 0) passes.unshift([w * 7, 0.07 * glow], [w * 3.5, 0.16 * glow])
      for (const [lw, al] of passes) {
        ctx.globalAlpha = al
        ctx.lineWidth = lw
        ctx.beginPath()
        ctx.moveTo(a[0], a[1])
        ctx.lineTo(end[0], end[1])
        ctx.stroke()
      }
    }

    // The two bodies (and Earth at the centre for night drawings).
    const [pa, pb] = trackAt(day)
    const dotAlpha = ramp(t, T_DOTS, T_DOTS + 0.7) * endFade
    if (geom.mode === 'night') dot(ctx, S([0, 0]), dotAlpha * 0.8, true)
    dot(ctx, S(pa), dotAlpha)
    dot(ctx, S(pb), dotAlpha)
    const labelAlpha = ramp(t, T_DOTS + 0.3, T_DOTS + 1.0) * (1 - ramp(t, T_DRAW + 0.4, T_DRAW + 1.4))
    label(ctx, copy.labels[0], S(pa), labelAlpha)
    label(ctx, copy.labels[1], S(pb), labelAlpha)
    if (geom.mode === 'night') label(ctx, 'Earth', S([0, 0]), labelAlpha)

    // Top band: the typed prelude, then the date counter.
    typed(ctx, t, 1 - ramp(t, T_DRAW - 0.2, T_DRAW + 0.5))
    if (t >= T_DRAW) {
      const d = Math.max(0, day)
      const years = Math.ceil(spanYears - 0.01)
      const year = Math.min(years, Math.floor(d / 365.256) + 1)
      // Couples count from two birthdays, so the headline is the year, not a calendar date.
      const [headline, counter] = geom.couple
        ? [`Year ${year} of ${years}`, 'counted from each birthday']
        : geom.mode === 'sunmoon'
          ? [monthYearAt(geom.birthDate, d), `Month ${Math.min(12, Math.floor(d / 30.44) + 1)} of 12`]
          : [monthYearAt(geom.birthDate, d), `Year ${year} of ${years}`]
      textBlock(ctx, [
        { text: headline, font: `400 ${em * 1.5}px ${FONT_DISPLAY}`, color: theme.text, size: em * 1.5 },
        { text: counter, font: `400 ${em * 0.8}px ${FONT_UI}`, color: theme.muted, size: em * 0.8 },
      ], topBand, ramp(t, T_DRAW + 0.3, T_DRAW + 1.0) * (1 - ramp(t, T_END + 0.4, T_END + 1.2)))
    }

    // Bottom band: "Your line.", birthdays, then the signature.
    const italic = (s: number) => `italic 400 ${s}px ${FONT_DISPLAY_ITALIC}`
    textBlock(ctx, [{ text: copy.yourLine, font: italic(em * 1.2), color: theme.text, size: em * 1.2 }], bottomBand,
      ramp(t, T_LINE + 0.6, T_LINE + 1.2) * (1 - ramp(t, T_DRAW + 0.6, T_DRAW + 1.3)))

    let current: { t: number; text: string } | undefined
    for (const m of milestones) if (m.t <= t && t < m.t + 1.8) current = m
    if (current) {
      const a = ramp(t, current.t, current.t + 0.3) * (1 - ramp(t, current.t + 1.3, current.t + 1.8))
      textBlock(ctx, [{ text: current.text, font: italic(em * 1.15), color: theme.muted, size: em * 1.15 }], bottomBand, a)
    }

    if (t >= T_END + 1.0) {
      ctx.font = italic(em * 1.45)
      const sigSize = em * 1.45 * Math.min(1, (W * 0.88) / ctx.measureText(copy.signature).width)
      textBlock(ctx, [{ text: copy.signature, font: italic(sigSize), color: theme.text, size: sigSize }],
        { y: bottomBand.y, h: bottomBand.h * 0.72 }, 1, smooth((t - T_END - 1.0) / 2.0))
      ctx.font = `400 ${em * 0.8}px ${FONT_UI}`
      const capSize = em * 0.8 * Math.min(1, (W * 0.88) / ctx.measureText(copy.caption).width)
      textBlock(ctx, [{ text: copy.caption, font: `400 ${capSize}px ${FONT_UI}`, color: theme.muted, size: capSize }],
        { y: bottomBand.y + bottomBand.h * 0.5, h: bottomBand.h * 0.4 }, ramp(t, T_END + 2.2, T_END + 3.0))
    }

    if (opts.wordmark) {
      textBlock(ctx, [{ text: 'betweentwoorbits', font: `500 ${em * 0.72}px ${FONT_UI}`, color: theme.muted, size: em * 0.72 }],
        { y: bottomEnd, h: H - bottomEnd }, 0.8)
    }
    ctx.globalAlpha = 1
  }

  return { duration, preludeStill: T_DRAW - 0.01, copy, events, render }
}
