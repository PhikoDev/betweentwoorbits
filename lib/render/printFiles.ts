/** Node only: the paid print files, from the same layout as the browser preview. */
import { createCanvas, PDFDocument } from '@napi-rs/canvas'
import type { OrbitGeometry } from '../orbits/types'
import { registerFonts } from '../video/mp4'
import type { Theme } from '../themes'
import { PRINT_FORMATS, cmToPt, cmToPx, drawPrint, type PrintCtx, type PrintText } from './print'

export type PrintFormat = keyof typeof PRINT_FORMATS

/** Raster print at an exact pixel size (the print service's recommended size). */
export async function renderPrintRaster(geom: OrbitGeometry, text: PrintText, theme: Theme, W: number, H: number, type: 'png' | 'jpeg'): Promise<Buffer> {
  registerFonts()
  const canvas = createCanvas(W, H)
  drawPrint(canvas.getContext('2d') as unknown as PrintCtx, geom, W, H, text, theme)
  return type === 'png' ? canvas.encode('png') : canvas.encode('jpeg', 95)
}

/** The download: 40 × 50 cm at 300 dpi. */
export async function renderPrintPng(geom: OrbitGeometry, text: PrintText, theme: Theme, format: PrintFormat = '40x50'): Promise<Buffer> {
  const { wCm, hCm } = PRINT_FORMATS[format]
  return renderPrintRaster(geom, text, theme, cmToPx(wCm), cmToPx(hCm), 'png')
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
