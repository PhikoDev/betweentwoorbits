/** Print on demand behind one interface (SPEC §7), so the provider can change. */

export interface Money {
  amount: number // in major units, e.g. 7.5
  currency: string
}

export interface PodItem {
  sku: string
  copies: number
  attributes?: Record<string, string>
}

export interface PodQuote {
  method: string
  items: Money
  shipping: Money
  tax: Money
  total: Money
}

export interface PodRecipient {
  name: string
  email?: string
  phone?: string
  address: {
    line1: string
    line2?: string
    postalCode: string
    city: string
    state?: string
    /** ISO 3166-1 alpha-2. */
    country: string
  }
}

export interface PodOrderInput {
  /** Our order id; also used as the idempotency key, so retries never print twice. */
  reference: string
  item: PodItem
  /** A public URL the provider downloads the print file from. */
  assetUrl: string
  recipient: PodRecipient
  shippingMethod: 'Budget' | 'Standard' | 'Express'
  /** Where the provider reports progress. */
  callbackUrl?: string
}

export type PodStage = 'in_progress' | 'complete' | 'cancelled'

export interface PodShipment {
  status: string
  carrier?: string
  trackingNumber?: string
  trackingUrl?: string
}

export interface PodStatus {
  id: string
  stage: PodStage
  shipments: PodShipment[]
  issues: string[]
}

export interface PodProvider {
  name: string
  quote(item: PodItem, country: string, currency: string): Promise<PodQuote[]>
  createOrder(input: PodOrderInput): Promise<{ id: string }>
  getStatus(id: string): Promise<PodStatus>
}
