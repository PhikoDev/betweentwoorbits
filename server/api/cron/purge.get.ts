/** GET /api/cron/purge (Vercel Cron, daily). Needs `Authorization: Bearer <NUXT_CRON_SECRET>`. */
export default defineEventHandler(async (event) => {
  const { cronSecret } = useRuntimeConfig()
  if (!cronSecret || getHeader(event, 'authorization') !== `Bearer ${cronSecret}`) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  return purgeOrders()
})
