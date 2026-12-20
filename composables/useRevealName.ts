/** The first name typed into the form. Kept in memory only: it is not in the URL unless the person shares a link with it. */
export const useRevealName = () => useState<string>('reveal-name', () => '')
