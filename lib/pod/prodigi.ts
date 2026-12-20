/**
 * Prodigi Print API v4 (https://www.prodigi.com/print-api/docs/v4/).
 * Sandbox: no charge, nothing is printed. Live: orders are produced and shipped.
 */
import type { Money, PodItem, PodOrderInput, PodProvider, PodQuote, PodStage, PodStatus } from './types'

export const PRODIGI_SANDBOX = 'https://api.sandbox.prodigi.com'
export const PRODIGI_LIVE = 'https://api.prodigi.com'

interface ProdigiMoney { amount: string; currency: string }

export class ProdigiError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message)
  }
}

const money = (m: ProdigiMoney | undefined): Money => ({ amount: Number(m?.amount ?? 0), currency: m?.currency ?? '' })

export function createProdigi(apiKey: string, baseUrl = PRODIGI_SANDBOX): PodProvider & { product(sku: string): Promise<unknown> } {
  async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${baseUrl}/v4.0${path}`, {
      method,
      headers: { 'X-API-Key': apiKey, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await res.json().catch(() => null) as Record<string, unknown> | null
    const outcome = String(data?.outcome ?? '').toLowerCase()
    if (!res.ok || outcome === 'validationfailed') {
      const detail = data?.failures ? JSON.stringify(data.failures) : String(data?.statusText ?? res.statusText)
      throw new ProdigiError(`Prodigi ${method} ${path}: ${res.status} ${outcome || ''} ${detail}`.trim(), res.status, data)
    }
    return data as T
  }

  return {
    name: 'prodigi',

    async quote(item: PodItem, country: string, currency: string): Promise<PodQuote[]> {
      const data = await call<{ quotes: { shipmentMethod: string; costSummary: Record<string, ProdigiMoney> }[] }>('POST', '/quotes', {
        destinationCountryCode: country,
        currencyCode: currency.toUpperCase(),
        items: [{ sku: item.sku, copies: item.copies, attributes: item.attributes ?? {}, assets: [{ printArea: 'default' }] }],
      })
      return data.quotes.map((q) => ({
        method: q.shipmentMethod,
        items: money(q.costSummary.items),
        shipping: money(q.costSummary.shipping),
        tax: money(q.costSummary.totalTax),
        total: money(q.costSummary.totalCost),
      }))
    },

    async createOrder(o: PodOrderInput): Promise<{ id: string }> {
      const { address: a } = o.recipient
      const data = await call<{ outcome: string; order: { id: string } }>('POST', '/orders', {
        merchantReference: o.reference,
        idempotencyKey: o.reference,
        shippingMethod: o.shippingMethod,
        callbackUrl: o.callbackUrl,
        recipient: {
          name: o.recipient.name,
          email: o.recipient.email,
          phoneNumber: o.recipient.phone,
          address: {
            line1: a.line1,
            line2: a.line2,
            postalOrZipCode: a.postalCode,
            townOrCity: a.city,
            stateOrCounty: a.state,
            countryCode: a.country,
          },
        },
        items: [{
          merchantReference: o.reference,
          sku: o.item.sku,
          copies: o.item.copies,
          // Same 4:5 ratio as our file; "fit" never crops the text at the bottom.
          sizing: 'fitPrintArea',
          attributes: o.item.attributes ?? {},
          assets: [{ printArea: 'default', url: o.assetUrl }],
        }],
        metadata: { source: 'betweentwoorbits' },
      })
      // "AlreadyExists" (same idempotency key) returns the first order: fine on retries.
      if (!data.order?.id) throw new ProdigiError(`Prodigi order ${data.outcome} without an id`, 200, data)
      return { id: data.order.id }
    },

    async getStatus(id: string): Promise<PodStatus> {
      const data = await call<{ order: {
        id: string
        status: { stage: string; issues?: { errorCode: string; description?: string }[] }
        shipments?: { status: string; carrier?: { name?: string } | string; tracking?: { url?: string; number?: string } }[]
      } }>('GET', `/orders/${encodeURIComponent(id)}`)
      const stage: PodStage = data.order.status.stage === 'Complete' ? 'complete'
        : data.order.status.stage === 'Cancelled' ? 'cancelled' : 'in_progress'
      return {
        id: data.order.id,
        stage,
        shipments: (data.order.shipments ?? []).map((s) => ({
          status: s.status,
          carrier: typeof s.carrier === 'string' ? s.carrier : s.carrier?.name,
          trackingNumber: s.tracking?.number || undefined,
          trackingUrl: s.tracking?.url || undefined,
        })),
        issues: (data.order.status.issues ?? []).map((i) => `${i.errorCode}${i.description ? `: ${i.description}` : ''}`),
      }
    },

    /** GET /products/{sku}: attributes, ships-to and recommended pixel sizes. */
    async product(sku: string) {
      return (await call<{ product: unknown }>('GET', `/products/${encodeURIComponent(sku)}`)).product
    },
  }
}
