/**
 * The one place for colours, line weights and alpha. Screen, print and video all read it.
 * Widths are in px at a 900 px drawing and scale linearly with size.
 */
export interface Theme {
  id: ThemeId
  label: string
  background: string
  line: string
  thinWidth: number
  thinAlpha: number
  boldWidth: number
  boldAlpha: number
  gold: string
  firstWidth: number
  firstAlpha: number
  text: string
  /** Secondary text. */
  muted: string
}

export type ThemeId = 'lavender' | 'ink' | 'night'

export const REFERENCE_SIZE = 900

/**
 * SPEC §4 gives 0.35 / 0.9 / 1.6 "px @ 900 px", but the reference images were made by
 * matplotlib, where those numbers are points (1/72 in) at 150 dpi: × 150/72 ≈ 2.08 px.
 * We match the reference look, so the widths below are the converted values.
 */
const PT_AT_150_DPI = 150 / 72
const base = {
  thinWidth: 0.35 * PT_AT_150_DPI,
  thinAlpha: 0.5,
  boldWidth: 0.9 * PT_AT_150_DPI,
  boldAlpha: 0.9,
  firstWidth: 1.6 * PT_AT_150_DPI,
  firstAlpha: 1,
}

export const THEMES: Record<ThemeId, Theme> = {
  lavender: { id: 'lavender', label: 'Lavender', ...base, background: '#faf8ff', line: '#4b3a78', gold: '#c9a24b', text: '#3a2f5c', muted: '#6f6596' },
  ink:      { id: 'ink',      label: 'Ink on cream', ...base, background: '#f7f2e8', line: '#1f1c24', gold: '#b08a3a', text: '#1f1c24', muted: '#6e6759' },
  night:    { id: 'night',    label: 'Gold on night', ...base, thinAlpha: 0.55, background: '#14111f', line: '#d9c79a', gold: '#f0c96a', text: '#e9e1cc', muted: '#9a90b8' },
}

/**
 * Canvas font stacks, the same as the page's CSS. Display: Bellefair (one weight, 400).
 * Italic lines: Spectral Light Italic, used as `italic 300`, because Bellefair has no italic.
 * Interface: Jost. The server registers the same woff2 files (lib/video/mp4.ts); Spectral is
 * registered there as "Spectral Italic" so it can never stand in for an upright face.
 * Browsers skip that name and use the page's "Spectral".
 */
export const FONT_DISPLAY = '"Bellefair", Georgia, serif'
export const FONT_DISPLAY_ITALIC = '"Spectral Italic", "Spectral", Georgia, serif'
export const FONT_UI = '"Jost Variable", Futura, "Helvetica Neue", Arial, sans-serif'

export const DEFAULT_THEME: ThemeId = 'lavender'

export function scaleWidth(px: number, size: number): number {
  return (px * size) / REFERENCE_SIZE
}
