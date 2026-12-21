import { SITE_MODE_KEY, useSiteMode, type SiteMode } from '~/composables/useSiteMode'

/** After hydration: take the mode the head script chose, and follow the system until the visitor picks one. */
export default defineNuxtPlugin((nuxtApp) => {
  const { apply } = useSiteMode()
  const system = window.matchMedia('(prefers-color-scheme: dark)')
  const stored = (): SiteMode | null => {
    try { const v = localStorage.getItem(SITE_MODE_KEY); return v === 'day' || v === 'night' ? v : null } catch { return null }
  }
  nuxtApp.hook('app:suspense:resolve', () => {
    apply(document.documentElement.dataset.mode === 'night' ? 'night' : 'day')
  })
  system.addEventListener('change', (e) => {
    if (!stored()) apply(e.matches ? 'night' : 'day')
  })
})
