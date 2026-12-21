/**
 * Day or night for the whole site. The choice lives in this browser only (localStorage); with
 * no choice the site follows the system setting. An inline script in <head> (nuxt.config.ts)
 * sets <html data-mode> before the first paint, so a night visitor never sees a light flash.
 * The server always renders 'day'; the real mode is read after hydration.
 */
export type SiteMode = 'day' | 'night'

export const SITE_MODE_KEY = 'bto-mode'
const THEME_COLOR: Record<SiteMode, string> = { day: '#faf8ff', night: '#14111f' }

export function useSiteMode() {
  const mode = useState<SiteMode>('site-mode', () => 'day')

  function apply(next: SiteMode) {
    mode.value = next
    document.documentElement.dataset.mode = next
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[next])
  }

  function set(next: SiteMode) {
    apply(next)
    try { localStorage.setItem(SITE_MODE_KEY, next) } catch { /* private mode: still works for this page */ }
  }

  return { mode: readonly(mode), set, toggle: () => set(mode.value === 'night' ? 'day' : 'night'), apply }
}
