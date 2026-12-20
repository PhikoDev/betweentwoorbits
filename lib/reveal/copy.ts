import type { OrbitGeometry } from '../orbits/types'
import { parseDate } from '../orbits/signs'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MS_PER_DAY = 86_400_000

const SIGN_NAME: Record<string, string> = {
  aries: 'Aries', taurus: 'Taurus', gemini: 'Gemini', cancer: 'Cancer', leo: 'Leo', virgo: 'Virgo',
  libra: 'Libra', scorpio: 'Scorpio', sagittarius: 'Sagittarius', capricorn: 'Capricorn', aquarius: 'Aquarius', pisces: 'Pisces',
}

export function signName(id: string): string {
  return SIGN_NAME[id] ?? id
}

function birthUtc(iso: string): number {
  const { y, m, d } = parseDate(iso)
  return Date.UTC(y, m - 1, d, 12)
}

/** "14 June 1992". Locale-free so browser and server agree. */
export function longDate(iso: string): string {
  const { y, m, d } = parseDate(iso)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** "March 1995" for a day offset from the birthday. */
export function monthYearAt(birthIso: string, days: number): string {
  const dt = new Date(birthUtc(birthIso) + days * MS_PER_DAY)
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`
}

export function ordinal(n: number): string {
  const s = n % 100
  if (s >= 11 && s <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/** Day offsets of each birthday after the first, within the span. */
export function birthdaysWithin(birthIso: string, spanDays: number): { n: number; day: number }[] {
  const { y, m, d } = parseDate(birthIso)
  const start = birthUtc(birthIso)
  const out: { n: number; day: number }[] = []
  for (let n = 1; ; n++) {
    // 29 Feb birthdays are marked on 28 Feb in common years.
    let dt = Date.UTC(y + n, m - 1, d, 12)
    if (new Date(dt).getUTCMonth() !== m - 1) dt = Date.UTC(y + n, m - 1, d - 1, 12)
    const day = Math.round((dt - start) / MS_PER_DAY)
    if (day > spanDays) break
    out.push({ n, day })
  }
  return out
}

/** A body's name inside a sentence: "Venus", "the Sun". */
const inSentence = (name: string) => (name === 'Sun' || name === 'Moon' ? `the ${name}` : name)

/** Who drew it: "Venus and Earth", "the Sun and the Moon", for couples "Venus and Mars". */
export function pairName(g: OrbitGeometry): string {
  if (g.mode === 'couple') return `${inSentence(g.names[0])} and ${inSentence(g.names[1])}`
  if (g.mode === 'sunmoon') return 'the Sun and the Moon'
  return `${g.names[1]} and Earth`
}

/** "Phil and Anna", "Phil", or undefined. */
export function bothNames(a?: string, b?: string): string | undefined {
  const names = [a?.trim(), b?.trim()].filter(Boolean)
  return names.length ? names.join(' and ') : undefined
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function yearsLabel(g: OrbitGeometry): string {
  const y = g.spanDays / 365.256
  const r = Math.round(y * 10) / 10
  const v = Number.isInteger(r) ? String(r) : r.toFixed(1)
  return `${v} ${v === '1' ? 'year' : 'years'}`
}

export interface RevealCopy {
  prelude: string
  yourLine: string
  signature: string
  caption: string
  labels: [string, string]
}

export function revealCopy(g: OrbitGeometry, name?: string, name2?: string): RevealCopy {
  if (g.couple) return coupleCopy(g, name, name2)
  const who = name?.trim()
  const date = longDate(g.birthDate)
  const greet = who ? `${who}, this` : 'This'
  let where: string
  if (g.mode === 'day') where = `is where ${g.names[1]} and Earth stood the day you were born.`
  else if (g.mode === 'night') where = `is where ${g.names[1]} stood, seen from Earth, the day you were born.`
  else where = 'is where the Sun and the Moon stood the day you were born.'
  return {
    prelude: `${date}. ${greet} ${where}`,
    yourLine: 'Your line.',
    signature: `Drawn by ${pairName(g)}, for ${who || 'you'}.`,
    caption: `${capital(pairName(g))}, ${yearsLabel(g)}, from ${date}`,
    labels: g.names,
  }
}

function coupleCopy(g: OrbitGeometry, name?: string, name2?: string): RevealCopy {
  const { a, b } = g.couple!
  const who = bothNames(name, name2)
  const dates = `${longDate(a.birthDate)} and ${longDate(b.birthDate)}`
  const greet = who ? `${who}, this` : 'This'
  const where = g.names[0] === g.names[1]
    ? `is where ${inSentence(g.names[0])} stood on each of your birthdays.`
    : `is where ${pairName(g)} stood on the days you were born.`
  const label = (planet: string, person?: string) => (person?.trim() ? `${planet}, ${person.trim()}` : planet)
  return {
    prelude: `${dates}. ${greet} ${where}`,
    yourLine: 'Your line, from one birthday to the other.',
    signature: `Drawn by ${pairName(g)}, for ${who ?? 'you two'}.`,
    caption: `${capital(pairName(g))}, ${yearsLabel(g)}, from ${dates}`,
    labels: [label(g.names[0], name), label(g.names[1], name2)],
  }
}
