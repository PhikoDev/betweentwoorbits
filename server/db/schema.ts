import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/**
 * One row per checkout. The drawing inputs (birthday, name, time, place) are kept only
 * until the download window ends, then cleared by the purge job; the payment facts stay
 * for bookkeeping.
 */
export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),
  /**
   * digital: pending → paid → rendering → ready → expired
   * physical: pending → paid → rendering → submitted → shipped → expired (or cancelled)
   */
  status: text('status', { enum: ['pending', 'paid', 'rendering', 'ready', 'submitted', 'shipped', 'cancelled', 'expired'] }).notNull(),
  kind: text('kind', { enum: ['digital', 'physical'] }).notNull().default('digital'),
  product: text('product').notNull(),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull(),
  stripeSessionId: text('stripe_session_id').unique(),
  email: text('email'),

  // Drawing inputs: cleared on purge.
  sign: text('sign'),
  birthDate: text('birth_date'),
  duration: text('duration'),
  endDate: text('end_date'),
  theme: text('theme'),
  name: text('name'),
  birthTime: text('birth_time'),
  place: text('place'),
  // Couples: the second person. Cleared on purge.
  sign2: text('sign2'),
  birthDate2: text('birth_date2'),
  name2: text('name2'),

  // Physical orders. The address is cleared on purge; the country stays.
  frame: text('frame'),
  shipCountry: text('ship_country'),
  shippingAmount: integer('shipping_amount'),
  /** JSON: { name, phone, address }. */
  shipping: text('shipping'),
  /** Secret parts of the URLs the print service fetches the file from and calls back on. */
  assetToken: text('asset_token').unique(),
  callbackToken: text('callback_token'),
  podProvider: text('pod_provider'),
  podOrderId: text('pod_order_id'),
  podStage: text('pod_stage'),
  podIssues: text('pod_issues'),
  carrier: text('carrier'),
  trackingNumber: text('tracking_number'),
  trackingUrl: text('tracking_url'),
  submittedAt: integer('submitted_at'),
  shippedAt: integer('shipped_at'),

  /** Digital only: when the buyer agreed to immediate delivery and the loss of the withdrawal right. */
  consentAt: integer('consent_at'),
  createdAt: integer('created_at').notNull(),
  paidAt: integer('paid_at'),
  claimedAt: integer('claimed_at'),
  readyAt: integer('ready_at'),
  emailedAt: integer('emailed_at'),
  expiresAt: integer('expires_at'),
  purgedAt: integer('purged_at'),
  downloadToken: text('download_token').unique(),
})

export type Order = typeof orders.$inferSelect
