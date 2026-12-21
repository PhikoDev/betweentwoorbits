/**
 * POST /api/render { date, sign?, date2?, sign2?, name?, name2?, duration?, today?, theme?, format, size? }
 * Returns the file. Nothing is stored or logged: the birthday lives only for this request.
 * Paid, unwatermarked print files come with checkout (build step 3).
 */
import { createCanvas } from '@napi-rs/canvas'
import { computeOrbits, isSignId, parseDate, signFromDate, type SignId } from '~/lib/orbits'
import { drawFrame, type Ctx2D } from '~/lib/render/canvas'
import { toSVG } from '~/lib/render/svg'
import { THEMES, FONT_UI, type ThemeId } from '~/lib/themes'
import { registerFonts } from '~/lib/render/fonts'
import { renderRevealMp4 } from '~/lib/video/mp4'

const VIDEO_SIZES: Record<string, [number, number]> = {
  '1080x1920': [1080, 1920],
  '1080x1350': [1080, 1350],
  '1080x1080': [1080, 1080],
}
const MAX_VIDEOS_AT_ONCE = 2
let videosRunning = 0

function bad(message: string): never {
  throw createError({ statusCode: 400, statusMessage: 'Bad request', message })
}

function validDate(v: unknown, field: string): string {
  if (typeof v !== 'string') bad(`${field} is missing.`)
  try { parseDate(v) } catch { bad(`${field} must be a real date as YYYY-MM-DD.`) }
  return v
}

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') bad('Send a JSON body.')

  const date = validDate(body.date, 'date')
  if (date < '1900-01-01') bad('Birthdays from 1900 onwards can be drawn.')
  const sign: SignId = typeof body.sign === 'string' ? (isSignId(body.sign) ? body.sign : bad('Unknown sign.')) : signFromDate(date)
  const date2 = body.date2 ? validDate(body.date2, 'date2') : undefined
  if (date2 && date2 < '1900-01-01') bad('Birthdays from 1900 onwards can be drawn.')
  const sign2: SignId | undefined = date2 ? (typeof body.sign2 === 'string' && isSignId(body.sign2) ? body.sign2 : signFromDate(date2)) : undefined
  const duration = !date2 && body.duration === 'sinceBirth' ? 'sinceBirth' : 'cycle'
  // "Today" comes from the visitor's clock, so since-birth matches what they watched.
  const today = duration === 'sinceBirth' ? validDate(body.today ?? new Date().toISOString().slice(0, 10), 'today') : undefined
  if (today && today <= date) bad('today must be after the birthday.')
  const themeId = (typeof body.theme === 'string' && body.theme in THEMES ? body.theme : 'lavender') as ThemeId
  const theme = THEMES[themeId]
  const cleanName = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) : undefined)
  const name = cleanName(body.name)
  const name2 = date2 ? cleanName(body.name2) : undefined
  const format = body.format
  if (format !== 'png' && format !== 'svg' && format !== 'mp4') bad('format must be png, svg or mp4.')

  const geom = computeOrbits({ sign, birthDate: date, duration, endDate: today, partner: date2 ? { birthDate: date2, sign: sign2 } : undefined })
  const base = `betweentwoorbits-${sign}-${date}${date2 ? `-${geom.couple!.b.sign}-${date2}` : ''}${duration === 'sinceBirth' ? '-since-birth' : ''}`
  setHeader(event, 'cache-control', 'no-store')

  if (format === 'mp4') {
    const dims = VIDEO_SIZES[String(body.size ?? '1080x1920')] ?? bad(`size must be one of ${Object.keys(VIDEO_SIZES).join(', ')}.`)
    if (videosRunning >= MAX_VIDEOS_AT_ONCE) {
      throw createError({ statusCode: 503, statusMessage: 'Busy', message: 'Many videos are being made right now.' })
    }
    videosRunning++
    try {
      const mp4 = await renderRevealMp4({ geom, theme, name, name2, sinceBirth: duration === 'sinceBirth', width: dims[0], height: dims[1] })
      setHeader(event, 'content-type', 'video/mp4')
      setHeader(event, 'content-disposition', `attachment; filename="${base}.mp4"`)
      return mp4
    } finally {
      videosRunning--
    }
  }

  const size = Math.min(3000, Math.max(300, Number(body.size) || 1200))
  if (format === 'svg') {
    const svg = toSVG(geom, { size, theme }).replace('</svg>',
      `<text x="${size / 2}" y="${size - 16}" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(size / 60)}" fill="${theme.muted}" opacity="0.7">Preview from betweentwoorbits</text>\n</svg>`)
    setHeader(event, 'content-type', 'image/svg+xml')
    setHeader(event, 'content-disposition', `attachment; filename="${base}-preview.svg"`)
    return svg
  }

  registerFonts()
  const canvas = createCanvas(size, size)
  const ctx = canvas.getContext('2d')
  drawFrame(ctx as unknown as Ctx2D, geom, { size, theme })
  ctx.globalAlpha = 0.7
  ctx.fillStyle = theme.muted
  ctx.textAlign = 'center'
  ctx.font = `500 ${Math.round(size / 60)}px ${FONT_UI}`
  ctx.fillText('Preview from betweentwoorbits', size / 2, size - size / 60)
  setHeader(event, 'content-type', 'image/png')
  setHeader(event, 'content-disposition', `attachment; filename="${base}-preview.png"`)
  return canvas.toBuffer('image/png')
})
