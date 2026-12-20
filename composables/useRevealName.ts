/**
 * The first names typed into the form. Kept in memory only: they are not in the URL unless
 * the person shares a link with them.
 */
export const useRevealName = () => useState<string>('reveal-name', () => '')
/** Couples: the second person's first name. */
export const useRevealName2 = () => useState<string>('reveal-name2', () => '')
