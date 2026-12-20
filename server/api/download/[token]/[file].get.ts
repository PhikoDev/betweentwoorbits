/** GET /api/download/:token/:file (png | pdf) → the paid file, no watermark. */
export default defineEventHandler(async (event) => {
  const order = await requireReadyOrder(getRouterParam(event, 'token'))
  const file = getRouterParam(event, 'file') as OrderFileId
  if (!(file in ORDER_FILES)) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'No such file.' })
  const data = await readOrderFile(order, file)
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Not found', message: 'The file is missing. Write to us and we will make it again.' })
  setHeader(event, 'content-type', ORDER_FILES[file].type)
  setHeader(event, 'content-length', data.size)
  setHeader(event, 'cache-control', 'private, no-store')
  setHeader(event, 'content-disposition', `attachment; filename="betweentwoorbits-${order.sign}-${order.birthDate}${order.sign2 ? `-${order.sign2}-${order.birthDate2}` : ''}.${file}"`)
  // Streamed: Vercel functions cannot return more than 4.5 MB in one piece.
  return sendStream(event, data.stream)
})
