/**
 * GET /api/cron/purge (Vercel Cron, daily). Needs `Authorization: Bearer <NUXT_CRON_SECRET>`.
 * Refreshes prints still on their way (in case a callback was missed), then purges.
 */
export default defineEventHandler(async (event) => {
  const { cronSecret } = useRuntimeConfig()
  if (!cronSecret || getHeader(event, 'authorization') !== `Bearer ${cronSecret}`) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  const refreshed = await refreshOpenPrintOrders()
  return { refreshed, ...(await purgeOrders()) }
})
