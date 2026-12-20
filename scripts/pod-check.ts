/**
 * pnpm pod:check: before selling prints, confirm each print product against Prodigi.
 * Shows the SKU's attributes, where it ships, the recommended pixel size, and what an order
 * costs us per zone next to what we charge. Needs NUXT_PRODIGI_API_KEY (sandbox is fine).
 */
import { createProdigi, PRODIGI_LIVE, PRODIGI_SANDBOX } from '../lib/pod/prodigi'
import { CURRENCY, PRODUCTS, SHIPPING_ZONES, formatPrice } from '../config/products'

const key = process.env.NUXT_PRODIGI_API_KEY
if (!key) {
  console.error('Set NUXT_PRODIGI_API_KEY (a sandbox key from the Prodigi dashboard) and run again.')
  process.exit(1)
}
const pod = createProdigi(key, process.env.NUXT_PRODIGI_LIVE === 'true' ? PRODIGI_LIVE : PRODIGI_SANDBOX)
let problems = 0

for (const p of Object.values(PRODUCTS)) {
  if (!p.pod) continue
  console.log(`\n${p.label}: ${p.pod.sku}`)
  type Variant = { attributes: Record<string, string>; shipsTo: string[]; printAreaSizes: Record<string, { horizontalResolution: number; verticalResolution: number }> }
  let product: { description?: string; attributes?: Record<string, string[]>; variants?: Variant[] }
  try {
    product = await pod.product(p.pod.sku) as typeof product
  } catch (e) {
    problems++
    console.log(`  ✗ SKU not found or not available: ${(e as Error).message}`)
    continue
  }
  console.log(`  ${product.description ?? ''}`)
  console.log(`  attributes: ${JSON.stringify(product.attributes ?? {})}`)
  for (const c of p.frameColors ?? []) {
    const ok = product.attributes?.color?.map((v) => v.toLowerCase()).includes(c)
    if (!ok) problems++
    console.log(`  ${ok ? '✓' : '✗'} frame colour "${c}"`)
  }
  const v = product.variants?.[0]
  const size = v?.printAreaSizes?.default
  if (size) {
    const same = size.horizontalResolution === p.pod.pixels[0] && size.verticalResolution === p.pod.pixels[1]
    console.log(`  ${same ? '✓' : '!'} recommended pixels ${size.horizontalResolution} × ${size.verticalResolution} (config: ${p.pod.pixels.join(' × ')})`)
  }
  const ships = new Set(product.variants?.flatMap((x) => x.shipsTo) ?? [])
  const missing = SHIPPING_ZONES.flatMap((z) => z.countries).filter((c) => !ships.has(c))
  console.log(missing.length ? `  ! does not ship to: ${missing.join(', ')}` : '  ✓ ships to every country we offer')

  for (const z of SHIPPING_ZONES) {
    const country = z.countries[0]!
    try {
      const attributes = p.frameColors ? { color: p.frameColors[0]! } : p.pod.attributes
      const [q] = await pod.quote({ sku: p.pod.sku, copies: 1, attributes }, country, CURRENCY)
      if (!q) continue
      const charge = (p.amount + z.amount) / 100
      const margin = charge - q.total.amount
      console.log(`  ${country}: costs ${q.total.amount.toFixed(2)} ${q.total.currency} (print ${q.items.amount.toFixed(2)}, shipping ${q.shipping.amount.toFixed(2)}, tax ${q.tax.amount.toFixed(2)}); we charge ${formatPrice(p.amount + z.amount)}; before Stripe fees ${margin.toFixed(2)}`)
    } catch (e) {
      problems++
      console.log(`  ✗ ${country}: no quote: ${(e as Error).message}`)
    }
  }
}
console.log(problems ? `\n${problems} problem(s) to fix in config/products.ts.` : '\nAll print products check out.')
process.exit(problems ? 1 : 0)
