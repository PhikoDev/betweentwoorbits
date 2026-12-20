/**
 * Where paid files live. Private Vercel Blob when a store is connected (on Vercel through
 * BLOB_STORE_ID and OIDC, locally through BLOB_READ_WRITE_TOKEN); otherwise the local
 * `.data/orders` folder, which is only for development: on Vercel the disk is temporary.
 */
import { del, get, put } from '@vercel/blob'

export interface StoredFile {
  stream: ReadableStream<Uint8Array>
  size: number
}

const blobConfigured = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)

function useBlob(): boolean {
  if (blobConfigured()) return true
  if (process.env.VERCEL) throw new Error('No Blob store is connected: paid files cannot be stored. Connect a private Blob store to the project.')
  return false
}

/** One folder per order: orders/<orderId>/<name>. */
const blobPath = (orderId: string, name: string) => `orders/${orderId}/${name}`
const localKey = (orderId: string, name: string) => `${orderId}:${name}`
const local = () => useStorage('orders')

export async function putOrderFile(orderId: string, name: string, data: Buffer, contentType: string): Promise<void> {
  if (useBlob()) {
    await put(blobPath(orderId, name), data, {
      access: 'private', contentType, addRandomSuffix: false, allowOverwrite: true,
    })
  } else {
    await local().setItemRaw(localKey(orderId, name), data)
  }
}

export async function getOrderFile(orderId: string, name: string): Promise<StoredFile | null> {
  if (useBlob()) {
    // No CDN cache: a file made again after a failed render must not come back stale.
    const r = await get(blobPath(orderId, name), { access: 'private', useCache: false })
    return r?.statusCode === 200 ? { stream: r.stream, size: r.blob.size } : null
  }
  const raw = await local().getItemRaw(localKey(orderId, name))
  if (!raw) return null
  const buf = Buffer.from(raw as ArrayBuffer)
  return { stream: new Response(buf).body!, size: buf.length }
}

export async function removeOrderFiles(orderId: string, names: string[]): Promise<void> {
  if (useBlob()) {
    // Deleting a path that does not exist is not an error.
    await del(names.map((n) => blobPath(orderId, n)))
  } else {
    for (const n of names) await local().removeItem(localKey(orderId, n))
  }
}
