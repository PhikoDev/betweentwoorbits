/** Size of the link-preview image made by /api/og (lib/render/shareCard.ts). */
export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const

/** The query a shared drawing link carries; the preview image takes the same one. */
export function shareQuery(q: Record<string, unknown>): URLSearchParams {
  const out = new URLSearchParams()
  for (const key of ['d', 's', 'd2', 's2', 'span', 'n', 'n2']) {
    const v = q[key]
    if (typeof v === 'string' && v) out.set(key, v.slice(0, 40))
  }
  return out
}
