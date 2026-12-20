/** Node only: the paid print files, from the same layout as the browser preview. */
import { createCanvas, PDFDocument } from '@napi-rs/canvas'
import type { OrbitGeometry } from '../orbits/types'
import { registerFonts } from '../video/mp4'
import type { Theme } from '../themes'
import { PRINT_FORMATS, cmToPt, cmToPx, drawPrint, type PrintCtx, type PrintText } from './print'

export type PrintFormat = keyof typeof PRINT_FORMATS

export async function renderPrintPng(geom: OrbitGeometry, text: PrintText, theme: Theme, format: PrintFormat = '40x50'): Promise<Buffer> {
  registerFonts()
  const { wCm, hCm } = PRINT_FORMATS[format]
  const W = cmToPx(wCm), H = cmToPx(hCm)
  const canvas = createCanvas(W, H)
  drawPrint(canvas.getContext('2d') as unknown as PrintCtx, geom, W, H, text, theme)
  return canvas.encode('png')
}

/** Vector PDF at the real paper size (fonts embedded). */
export function renderPrintPdf(geom: OrbitGeometry, text: PrintText, theme: Theme, format: PrintFormat = '40x50'): Buffer {
  registerFonts()
  const { wCm, hCm } = PRINT_FORMATS[format]
  const W = cmToPt(wCm), H = cmToPt(hCm)
  const doc = new PDFDocument({ title: 'betweentwoorbits', creator: 'betweentwoorbits' })
  const ctx = doc.beginPage(W, H)
  drawPrint(ctx as unknown as PrintCtx, geom, W, H, text, theme)
  doc.endPage()
  return doc.close()
}
