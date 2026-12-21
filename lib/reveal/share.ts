/**
 * The words of a link preview: the card image (lib/render/shareCard.ts) and the page's
 * og:title / og:description use the same text, so a preview never contradicts its picture.
 * Pure: no DOM, no Node.
 */
import type { OrbitGeometry } from '../orbits/types'
import { bothNames, capital, longDate, pairName } from './copy'

export interface ShareText {
  /** On the card, large: "Venus and Earth". */
  title: string
  /** On the card, italic, only with names: "for Phil and Anna". */
  forLine?: string
  /** On the card, small: "Drawn from the real sky on 14 June 1992". */
  dateLine: string
  /** og:title */
  ogTitle: string
  /** og:description */
  description: string
  /** og:image:alt */
  alt: string
}

/** Text for a shared drawing; without a drawing, the site's own preview. */
export function shareText(g?: OrbitGeometry | null, name?: string, name2?: string): ShareText {
  if (!g) {
    return {
      title: 'Your planet and Earth',
      dateLine: 'Drawn from the real sky on your birthday',
      ogTitle: 'between two orbits: the sky on your birthday, drawn',
      description: 'Enter your birthday and watch your ruling planet and Earth draw a picture, starting from the real sky on the day you were born.',
      alt: 'Fine lavender lines between the orbits of Venus and Earth, forming a five-petalled rose.',
    }
  }
  const title = capital(pairName(g))
  const who = g.couple ? bothNames(name, name2) : name?.trim() || undefined
  const dates = g.couple
    ? `${longDate(g.couple.a.birthDate)} and ${longDate(g.couple.b.birthDate)}`
    : longDate(g.birthDate)
  return {
    title,
    forLine: who ? `for ${who}` : undefined,
    dateLine: `Drawn from the real sky on ${dates}`,
    ogTitle: who ? `${title}, for ${who}` : `${title}, from ${dates}`,
    description: `Drawn from the real sky on ${dates}. Enter a birthday to see the drawing it makes.`,
    alt: `Fine lines between ${pairName(g)}, drawn from their positions on ${dates}.`,
  }
}
