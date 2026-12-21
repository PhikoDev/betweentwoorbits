import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { computeOrbits, signFromDate } from '../lib/orbits'
import { createScene, type RevealCtx } from '../lib/reveal/scene'
import { registerFonts } from '../lib/render/fonts'
import { THEMES } from '../lib/themes'
registerFonts()
const [date, W, H, out, name] = [process.argv[2]!, Number(process.argv[3]), Number(process.argv[4]), process.argv[5]!, process.argv[6]]
const geom = computeOrbits({ sign: signFromDate(date), birthDate: date })
const mk = (w: number, h: number) => { const c = createCanvas(w, h); return { canvas: c, ctx: c.getContext('2d') as unknown as RevealCtx } }
const scene = createScene({ geom, width: W, height: H, fontPx: Math.round(Math.min(W, H * 0.75) / 24), createLayer: mk, name, wordmark: true })
const times = [2.2, 4.6, 6.5, 14, 23.5, scene.duration]
const sheet = createCanvas(W * times.length / 2, H / 2), sg = sheet.getContext('2d')
const main = mk(W, H)
times.forEach((t, i) => { scene.render(main.ctx, t); sg.drawImage(main.canvas as any, i * W / 2, 0, W / 2, H / 2) })
writeFileSync(out, sheet.toBuffer('image/png'))
console.log('duration', scene.duration.toFixed(1), 'events', scene.events.length, scene.copy)
