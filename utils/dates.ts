/** Today as YYYY-MM-DD in the visitor's own time zone. */
export function todayIso(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const EARLIEST_BIRTHDAY = '1900-01-01'

/** Returns an error message, or null if the birthday can be drawn. */
export function birthdayError(iso: string | undefined | null): string | null {
  if (!iso) return 'Enter your birthday to draw your sky.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Enter your birthday as a date, for example 14 June 1992.'
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return 'That date does not exist. Check the day and month.'
  if (iso < EARLIEST_BIRTHDAY) return 'Birthdays from 1900 onwards can be drawn.'
  if (iso > todayIso()) return 'That birthday is still to come. Enter a date up to today.'
  return null
}
