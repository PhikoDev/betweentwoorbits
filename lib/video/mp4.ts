/**
 * Node only: renders the reveal scene to MP4 with @napi-rs/canvas and ffmpeg.
 * Used by the CLI (social content) and the /api/render route (share video).
 */
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import ffmpegPath from 'ffmpeg-static'
import type { OrbitGeometry } from '../orbits/types'
import { createScene, type RevealCtx } from '../reveal/scene'
import type { Theme } from '../themes'

let fontsReady = false
export function registerFonts(): void {
  if (fontsReady) return
  const require = createRequire(import.meta.url)
  const file = (pkg: string, name: string) => require.resolve(`${pkg}/files/${name}`)
  const bodoni = '@fontsource-variable/bodoni-moda'
  const hanken = '@fontsource-variable/hanken-grotesk'
  for (const sub of ['latin', 'latin-ext']) {
    GlobalFonts.registerFromPath(file(bodoni, `bodoni-moda-${sub}-wght-normal.woff2`), 'Bodoni Moda Variable')
    GlobalFonts.registerFromPath(file(bodoni, `bodoni-moda-${sub}-wght-italic.woff2`), 'Bodoni Moda Italic')
    GlobalFonts.registerFromPath(file(hanken, `hanken-grotesk-${sub}-wght-normal.woff2`), 'Hanken Grotesk Variable')
  }
  fontsReady = true
}

export interface VideoOptions {
  geom: OrbitGeometry
  theme: Theme
  name?: string
  name2?: string
  sinceBirth?: boolean
  width?: number
  height?: number
  fps?: number
  drawSeconds?: number
  /** Seconds to hold the last frame. */
  hold?: number
  onProgress?: (fraction: number) => void
}

/** Returns the MP4 bytes (H.264, yuv420p, no audio). */
export async function renderRevealMp4(o: VideoOptions): Promise<Buffer> {
  if (!ffmpegPath) throw new Error('ffmpeg binary not found (ffmpeg-static)')
  registerFonts()
  const width = o.width ?? 1080
  const height = o.height ?? 1920
  const fps = o.fps ?? 30
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d') as unknown as RevealCtx
  const scene = createScene({
    geom: o.geom,
    width,
    height,
    fontPx: Math.round(Math.min(width, height * 0.75) / 24),
    theme: o.theme,
    name: o.name,
    name2: o.name2,
    sinceBirth: o.sinceBirth,
    drawSeconds: o.drawSeconds ?? 16,
    wordmark: true,
    createLayer: (w, h) => {
      const c = createCanvas(w, h)
      return { canvas: c, ctx: c.getContext('2d') as unknown as RevealCtx }
    },
  })
  const dir = await mkdtemp(join(tmpdir(), 'b2o-'))
  const file = join(dir, 'reveal.mp4')
  const frames = Math.ceil((scene.duration + (o.hold ?? 1.5)) * fps)

  const ff = spawn(ffmpegPath as unknown as string, [
    '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    // faststart needs a seekable output, so write to a temp file rather than stdout.
    '-movflags', '+faststart', '-y', file,
  ])
  let stderr = ''
  let failed = false
  ff.stderr.on('data', (c: Buffer) => { stderr += c.toString() })
  let wake: (() => void) | null = null
  const resume = () => { wake?.(); wake = null }
  ff.stdin.on('error', () => { failed = true; resume() }) // reported with stderr below
  ff.stdin.on('drain', resume)
  ff.on('close', () => { failed = true; resume() })
  const done = new Promise<void>((resolve, reject) => {
    ff.on('error', reject)
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${stderr}`))))
  })

  for (let i = 0; i < frames && !failed; i++) {
    scene.render(ctx, Math.min(i / fps, scene.duration))
    const ok = ff.stdin.write(canvas.data())
    if (!ok && !failed) await new Promise<void>((r) => { wake = r })
    if (o.onProgress && i % fps === 0) o.onProgress(i / frames)
  }
  ff.stdin.end()
  try {
    await done
    return await readFile(file)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
