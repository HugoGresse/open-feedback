/** A page of the website (website/), which is in English and in French. */
export const websiteUrl = (path: string, language?: string) =>
    language?.startsWith('fr') ? `/fr${path}` : path
