/** Products and prices (SPEC §9). Amounts in the smallest currency unit (Rappen). */
export const CURRENCY = 'chf'

export type ProductId = 'digital' | 'print' | 'framed' | 'couple'

export interface Product {
  id: ProductId
  label: string
  /** One line on what the buyer gets. */
  summary: string
  amount: number
  /** Sold now. Prints follow after test prints (build step 4), couples in step 5. */
  available: boolean
}

export const PRODUCTS: Record<ProductId, Product> = {
  digital: {
    id: 'digital',
    label: 'Print file',
    summary: 'PNG at 300 dpi for 40 × 50 cm, and a vector PDF.',
    amount: 1900,
    available: true,
  },
  print: { id: 'print', label: 'Unframed print', summary: '40 × 50 cm on matte art paper.', amount: 4900, available: false },
  framed: { id: 'framed', label: 'Framed print', summary: '40 × 50 cm in a thin oak frame.', amount: 11900, available: false },
  couple: { id: 'couple', label: 'Couple print file', summary: 'Two birthdays, two planets, one drawing.', amount: 2900, available: false },
}

/** How long download links work, and how long we keep the birthday for an order. */
export const DOWNLOAD_DAYS = 30

export function formatPrice(amount: number, currency = CURRENCY): string {
  return new Intl.NumberFormat('en-CH', { style: 'currency', currency: currency.toUpperCase() }).format(amount / 100)
}
