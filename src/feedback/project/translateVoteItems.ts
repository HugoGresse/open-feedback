import type { VoteItem } from '../../core/models'

const getBaseLanguage = (language: string) => language.split('-')[0]

/** The translation for the browser language, or else for another region. */
const getClosestTranslation = <T>(
    translations: Record<string, T> | undefined,
    browserLanguage: string
): T | undefined => {
    if (!translations) {
        return undefined
    }
    const exactMatch = translations[browserLanguage]
    if (exactMatch) {
        return exactMatch
    }
    const sameLanguage = Object.keys(translations).find(
        (language) =>
            language &&
            getBaseLanguage(language) === getBaseLanguage(browserLanguage)
    )
    return sameLanguage === undefined ? undefined : translations[sameLanguage]
}

/** The names and scale labels of the voting form in the browser language. */
export const translateVoteItems = (
    voteItems: VoteItem[] | undefined,
    browserLanguage: string | undefined
): VoteItem[] => {
    if (!voteItems || !browserLanguage) {
        return voteItems ?? []
    }

    return voteItems.map((item) => {
        const { name, languages, scale } = item
        const labels = getClosestTranslation(scale?.languages, browserLanguage)
        return {
            ...item,
            ...(languages && {
                name:
                    getClosestTranslation(languages, browserLanguage) ||
                    name ||
                    '',
            }),
            ...(scale && {
                scale: {
                    ...scale,
                    labels: scale.labels.map(
                        (label, index) => labels?.[index] || label
                    ),
                },
            }),
        }
    })
}
