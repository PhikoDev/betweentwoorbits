/** Products, prices and shipping (SPEC §9). Amounts in the smallest currency unit (Rappen). */
export const CURRENCY = 'chf'

export type ProductId = 'digital' | 'print' | 'framed' | 'couple'
export type FrameColor = 'black' | 'white' | 'natural'

export interface PodSpec {
  /** Prodigi SKU. Check with `pnpm pod:check` before going live. */
  sku: string
  /** Fixed attributes sent with every order of this product. */
  attributes?: Record<string, string>
  /** Print file size in px (16 × 20 in at 300 dpi). `pnpm pod:check` shows Prodigi's recommended size. */
  pixels: [number, number]
}

export interface Product {
  id: ProductId
  label: string
  /** One line on what the buyer gets. */
  summary: string
  amount: number
  available: boolean
  kind: 'digital' | 'physical'
  pod?: PodSpec
  frameColors?: FrameColor[]
}

export const PRODUCTS: Record<ProductId, Product> = {
  digital: {
    id: 'digital',
    label: 'Print file',
    summary: 'PNG at 300 dpi for 40 × 50 cm, and a vector PDF.',
    amount: 1900,
    available: true,
    kind: 'digital',
  },
  print: {
    id: 'print',
    label: 'Unframed print',
    summary: 'Fine art print on matte archival paper, 40 × 50 cm (16 × 20 in).',
    amount: 4900,
    available: true,
    kind: 'physical',
    // Unconfirmed SKU: Prodigi's fine art print, 16 × 20 in. Verify with `pnpm pod:check`.
    pod: { sku: 'GLOBAL-FAP-16X20', pixels: [4800, 6000] },
  },
  framed: {
    id: 'framed',
    label: 'Framed print',
    summary: 'Fine art print in a classic wooden frame with a white mount, 40 × 50 cm (16 × 20 in).',
    amount: 11900,
    available: true,
    kind: 'physical',
    // Unconfirmed SKU: classic frame with mount, 16 × 20 in. Verify with `pnpm pod:check`.
    pod: { sku: 'GLOBAL-CFPM-16X20', pixels: [4800, 6000] },
    frameColors: ['black', 'white', 'natural'],
  },
  couple: { id: 'couple', label: 'Couple print file', summary: 'Two birthdays, two planets, one drawing.', amount: 2900, available: false, kind: 'digital' },
}

export const FRAME_COLORS: Record<FrameColor, { label: string; hex: string }> = {
  black: { label: 'Black', hex: '#24212a' },
  white: { label: 'White', hex: '#f3f1ec' },
  natural: { label: 'Natural wood', hex: '#c9a982' },
}

export interface ShippingZone {
  id: string
  label: string
  countries: string[]
  amount: number
  /** Working days, from order to delivery. */
  days: [number, number]
}

const EU = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE']

/** Flat shipping per zone, charged in Stripe. Check against `pnpm pod:check` quotes. */
export const SHIPPING_ZONES: ShippingZone[] = [
  { id: 'ch', label: 'Switzerland and Liechtenstein', countries: ['CH', 'LI'], amount: 1200, days: [6, 10] },
  { id: 'eu', label: 'European Union', countries: EU, amount: 900, days: [5, 9] },
  { id: 'europe', label: 'United Kingdom and Norway', countries: ['GB', 'NO'], amount: 1200, days: [5, 9] },
  { id: 'na', label: 'United States and Canada', countries: ['US', 'CA'], amount: 1500, days: [6, 12] },
  { id: 'oceania', label: 'Australia and New Zealand', countries: ['AU', 'NZ'], amount: 1900, days: [7, 14] },
]

export const SHIP_COUNTRIES = SHIPPING_ZONES.flatMap((z) => z.countries)

export function zoneFor(country: string): ShippingZone | undefined {
  return SHIPPING_ZONES.find((z) => z.countries.includes(country))
}

/** How long download links work, and how long we keep the birthday after delivery. */
export const DOWNLOAD_DAYS = 30

export function formatPrice(amount: number, currency = CURRENCY): string {
  return new Intl.NumberFormat('en-CH', { style: 'currency', currency: currency.toUpperCase() }).format(amount / 100)
}
