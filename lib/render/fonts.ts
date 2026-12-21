/**
 * Registers the site's fonts with @napi-rs/canvas, for everything rendered on the server
 * (videos, print files, link previews). Node only. Spectral is registered as
 * "Spectral Italic" so it can never stand in for an upright face (see lib/themes.ts).
 */
import { createRequire } from 'node:module'
import { GlobalFonts } from '@napi-rs/canvas'

let fontsReady = false

export function registerFonts(): void {
  if (fontsReady) return
  const require = createRequire(import.meta.url)
  const file = (pkg: string, name: string) => require.resolve(`${pkg}/files/${name}`)
  for (const sub of ['latin', 'latin-ext']) {
    GlobalFonts.registerFromPath(file('@fontsource/bellefair', `bellefair-${sub}-400-normal.woff2`), 'Bellefair')
    GlobalFonts.registerFromPath(file('@fontsource/spectral', `spectral-${sub}-300-italic.woff2`), 'Spectral Italic')
    GlobalFonts.registerFromPath(file('@fontsource-variable/jost', `jost-${sub}-wght-normal.woff2`), 'Jost Variable')
  }
  fontsReady = true
}
