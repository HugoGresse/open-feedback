export const LOCALES = ['en', 'fr'] as const
export type Locale = (typeof LOCALES)[number]

/** English has no prefix: `/legal/privacy/` and `/fr/legal/privacy/`. */
export const localizePath = (locale: Locale, path: string) =>
    locale === 'en' ? path : `/${locale}${path}`

export const otherLocale = (locale: Locale): Locale =>
    locale === 'en' ? 'fr' : 'en'
