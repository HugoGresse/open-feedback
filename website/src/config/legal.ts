import { type CollectionEntry, getCollection } from 'astro:content'
import type { Locale } from '../i18n/locales.ts'

// The legal notice, the privacy policy and the terms are drafts: facts are
// missing, and someone who knows data protection law has to review them. They
// are built for the previews and locally, never for production. To publish one,
// fill in what is marked "TO COMPLETE" and remove `draft: true` from it, in
// both languages (src/content/legal).
const SHOW_DRAFTS = import.meta.env.MODE !== 'production'

const TO_COMPLETE = /TO COMPLETE|À COMPLÉTER/

export interface LegalPage {
    slug: string
    locale: Locale
    entry: CollectionEntry<'legal'>
}

export const getLegalPages = async (): Promise<LegalPage[]> => {
    const entries = await getCollection('legal')
    for (const { id, data, body } of entries) {
        if (!data.draft && TO_COMPLETE.test(body ?? '')) {
            throw new Error(`${id} is published with parts left to complete`)
        }
    }
    return entries
        .filter(({ data }) => SHOW_DRAFTS || !data.draft)
        .map((entry) => {
            const [locale, slug] = entry.id.split('/') as [Locale, string]
            return { slug, locale, entry }
        })
}
