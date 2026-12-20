import { createFakePod } from '~/lib/pod/fake'
import { PRODIGI_LIVE, PRODIGI_SANDBOX, createProdigi } from '~/lib/pod/prodigi'
import type { PodProvider } from '~/lib/pod/types'

let pod: PodProvider | undefined

/** Prodigi when a key is set (sandbox unless NUXT_PRODIGI_LIVE=true). Development falls back to a fake. */
export function usePod(): PodProvider {
  if (pod) return pod
  const { prodigiApiKey, prodigiLive } = useRuntimeConfig()
  if (prodigiApiKey) {
    pod = createProdigi(prodigiApiKey, String(prodigiLive) === 'true' ? PRODIGI_LIVE : PRODIGI_SANDBOX)
  } else if (import.meta.dev) {
    pod = createFakePod()
  } else {
    throw new Error('NUXT_PRODIGI_API_KEY is not set: prints cannot be ordered.')
  }
  return pod
}
