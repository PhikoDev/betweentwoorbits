import type { PodProvider, PodStatus } from './types'

/**
 * Development stand-in when no Prodigi key is set: accepts every order, then reports it as
 * shipped whenever asked. Never used in production (see usePod).
 */
export function createFakePod(log: (msg: string) => void = console.info): PodProvider {
  return {
    name: 'fake',
    async quote() {
      const m = (amount: number) => ({ amount, currency: 'CHF' })
      return [{ method: 'Standard', items: m(22), shipping: m(9), tax: m(0), total: m(31) }]
    },
    async createOrder(o) {
      const id = `ord_fake_${o.reference.slice(0, 8)}`
      log(`[pod:fake] order ${id} for ${o.recipient.name}, ${o.recipient.address.country}: ${o.item.sku} ${JSON.stringify(o.item.attributes ?? {})}\n  asset ${o.assetUrl}`)
      return { id }
    },
    async getStatus(id): Promise<PodStatus> {
      return {
        id,
        stage: 'complete',
        shipments: [{ status: 'Shipped', carrier: 'Swiss Post', trackingNumber: '99.00.123456.78901234', trackingUrl: 'https://service.post.ch/ekp-web/ui/entry/search/99.00.123456.78901234' }],
        issues: [],
      }
    },
  }
}
