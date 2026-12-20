/**
 * pnpm render <sign|all> <YYYY-MM-DD> [--since-birth] [--today YYYY-MM-DD]
 *              [--format png|svg|mp4] [--size 900] [--theme lavender|ink|night] [--out dir]
 * A date alone (pnpm render 1992-06-14) renders that birthday's own sign.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { SIGN_IDS, computeOrbits, isSignId, signFromDate, type SignId } from '../lib/orbits'
import { THEMES, type ThemeId } from '../lib/themes'
import { toSVG } from '../lib/render/svg'
import { drawFrame, type Ctx2D } from '../lib/render/canvas'

function usage(msg?: string): never {
  if (msg) console.error(`error: ${msg}\n`)
  console.error('usage: pnpm render <sign|all> <YYYY-MM-DD> [--since-birth] [--today YYYY-MM-DD] [--format png|svg|mp4] [--size N] [--theme lavender|ink|night] [--out dir]')
  process.exit(1)
}

const args = process.argv.slice(2)
const pos: string[] = []
const flags: Record<string, string | true> = {}
for (let i = 0; i < args.length; i++) {
  const a = args[i]!
  if (a.startsWith('--')) {
    const next = args[i + 1]
    if (next && !next.startsWith('--') && a !== '--since-birth') { flags[a.slice(2)] = next; i++ }
    else flags[a.slice(2)] = true
  } else pos.push(a)
}

let target: string | undefined, date: string | undefined
if (pos.length === 1) date = pos[0]
else [target, date] = pos
if (!date) usage('missing date')

const todayIso = new Date().toISOString().slice(0, 10)
const format = (flags.format as string) ?? 'png'
const size = Number(flags.size ?? 900)
const themeId = (flags.theme as ThemeId) ?? 'lavender'
const outDir = (flags.out as string) ?? 'out'
const sinceBirth = flags['since-birth'] === true
const today = (flags.today as string) ?? todayIso

if (!['png', 'svg', 'mp4'].includes(format)) usage(`unknown format "${format}"`)
if (format === 'mp4') usage('mp4 is not built yet (comes with the share video, build step 2)')
if (!THEMES[themeId]) usage(`unknown theme "${themeId}"`)
if (!Number.isFinite(size) || size < 100) usage('bad --size')

let signs: SignId[]
try {
  if (!target) signs = [signFromDate(date)]
  else if (target === 'all') signs = SIGN_IDS
  else if (isSignId(target)) signs = [target]
  else usage(`unknown sign "${target}"`)
} catch (e) {
  usage((e as Error).message)
}

mkdirSync(outDir, { recursive: true })
const theme = THEMES[themeId]
for (const sign of signs!) {
  const t0 = performance.now()
  const geom = computeOrbits({
    sign,
    birthDate: date,
    duration: sinceBirth ? 'sinceBirth' : 'cycle',
    endDate: sinceBirth ? today : undefined,
  })
  const name = `${sign}_${geom.body}_${geom.mode}_${date}${sinceBirth ? '_since-birth' : ''}.${format}`
  const file = join(outDir, name)
  if (format === 'svg') {
    writeFileSync(file, toSVG(geom, { size, theme }))
  } else {
    const canvas = createCanvas(size, size)
    drawFrame(canvas.getContext('2d') as unknown as Ctx2D, geom, { size, theme })
    writeFileSync(file, canvas.toBuffer('image/png'))
  }
  const ms = Math.round(performance.now() - t0)
  console.log(`${file}  (${geom.thin.length} thin, ${geom.bold.length} bold, step ${geom.stepDays} d, ${ms} ms)`)
}
