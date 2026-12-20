/**
 * GET /api/pod/asset/:token.jpg: the print file, for the print service to download.
 * Public by design (the service fetches without credentials); the token is the secret.
 */
export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, 'file') ?? ''
  const match = /^([\w-]{20,64})\.jpg$/.exec(file)
  const order = match ? await findOrder({ assetToken: match[1] }) : undefined
  const data = order ? await readPrintAsset(order) : null
  if (!order || !data) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  setHeader(event, 'content-type', 'image/jpeg')
  setHeader(event, 'content-length', data.size)
  setHeader(event, 'cache-control', 'private, no-store')
  setHeader(event, 'x-robots-tag', 'noindex')
  return sendStream(event, data.stream)
})
