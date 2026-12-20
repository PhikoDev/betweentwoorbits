import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/**
 * One row per checkout. The drawing inputs (birthday, name, time, place) are kept only
 * until the download window ends, then cleared by the purge job; the payment facts stay
 * for bookkeeping.
 */
export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),
  status: text('status', { enum: ['pending', 'paid', 'rendering', 'ready', 'expired'] }).notNull(),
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

  /** When the buyer agreed to immediate delivery and the loss of the withdrawal right. */
  consentAt: integer('consent_at').notNull(),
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
