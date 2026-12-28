import type { ScaleSettings } from '../../../../../functions/src/helpers/scaleVotes'

export type ScaleBest = ScaleSettings['best']

/** Odd: a scale needs a middle. */
export const SCALE_STEP_COUNTS = [3, 5, 7]
const DEFAULT_STEP_COUNT = 5
/** The languages the admin is translated in, and so has default labels in. */
const ADMIN_LANGUAGES = ['en', 'fr']

/**
 * The default labels of a scale in a language, the one of the admin without
 * `language`. Undefined for a language the admin is not translated in.
 */
export type GetDefaultLabels = (
    best: ScaleBest,
    stepCount: number,
    language?: string
) => string[] | undefined

const isSame = (a: string[], b: string[] | undefined) =>
    a.length === b?.length && a.every((label, index) => label === b[index])

/** The labels of a scale resized to other default ones, or kept. */
const resizeLabels = (
    labels: string[],
    defaultLabels: string[] | undefined,
    stepCount: number
): string[] => {
    if (labels.length === stepCount) {
        return labels
    }
    // The ends and the middle stay where they are
    const adapted = Array.from(
        { length: stepCount },
        (_, index) => defaultLabels?.[index] ?? ''
    )
    adapted[0] = labels[0]
    adapted[Math.floor(stepCount / 2)] = labels[Math.floor(labels.length / 2)]
    adapted[stepCount - 1] = labels[labels.length - 1]
    return adapted
}

export const createScale = (
    getDefaultLabels: GetDefaultLabels,
    languages: string[]
): ScaleSettings => {
    const best = 'high'
    const translations = languages.flatMap((language) => {
        const labels = getDefaultLabels(best, DEFAULT_STEP_COUNT, language)
        return labels ? [[language, labels] as const] : []
    })
    return {
        best,
        labels: getDefaultLabels(best, DEFAULT_STEP_COUNT) ?? [],
        languages: Object.fromEntries(translations),
        showLabels: false,
        notApplicable: false,
    }
}

/**
 * Another meaning or number of steps, with default labels, or with the ones it
 * had the last time it was like this: the saved votes come back with them.
 */
export const changeScale = (
    scale: ScaleSettings,
    {
        best = scale.best,
        stepCount = scale.labels.length,
    }: { best?: ScaleBest; stepCount?: number },
    getDefaultLabels: GetDefaultLabels,
    /** What the scale was before, the last first. */
    earlierScales: ScaleSettings[] = []
): ScaleSettings => {
    const restored = earlierScales.find(
        (earlier) =>
            earlier.best === best && earlier.labels.length === stepCount
    )
    // They may have been written from the admin in another language
    const getDefaultLanguage = (labels: string[]) =>
        ADMIN_LANGUAGES.find((language) =>
            isSame(
                labels,
                getDefaultLabels(scale.best, labels.length, language)
            )
        )

    const adapt = (labels: string[], language?: string) => {
        const newLabels =
            (language ? restored?.languages?.[language] : restored?.labels) ??
            getDefaultLabels(
                best,
                stepCount,
                getDefaultLanguage(labels) ?? language
            )
        // With another meaning, the translations follow the labels
        const isReplaced = getDefaultLanguage(
            best === scale.best ? labels : scale.labels
        )
        return isReplaced
            ? newLabels
            : resizeLabels(labels, newLabels, stepCount)
    }
    const translations = Object.entries({
        ...restored?.languages,
        ...scale.languages,
    }).flatMap(([language, labels]) => {
        const adapted = adapt(labels, language)
        return adapted ? [[language, adapted] as const] : []
    })
    return {
        ...scale,
        best,
        labels: adapt(scale.labels) ?? scale.labels,
        languages: Object.fromEntries(translations),
    }
}

export const setScaleLabel = (
    scale: ScaleSettings,
    index: number,
    label: string,
    language?: string
): ScaleSettings => {
    if (language === undefined) {
        return { ...scale, labels: scale.labels.with(index, label) }
    }
    const labels = scale.labels.map(
        (_, index) => scale.languages?.[language]?.[index] ?? ''
    )
    return {
        ...scale,
        languages: {
            ...scale.languages,
            [language]: labels.with(index, label),
        },
    }
}

/** Whether the votes on a scale would mean something else on the other. */
export const isOtherScale = (
    a: ScaleSettings | undefined,
    b: ScaleSettings | undefined
): boolean => a?.best !== b?.best || a?.labels.length !== b?.labels.length

export const hasMissingLabel = ({ labels }: ScaleSettings): boolean =>
    labels.some((label) => !label.trim())

/** As it is saved: no space around the labels, no empty translation. */
export const cleanScale = ({
    labels,
    languages = {},
    ...scale
}: ScaleSettings): ScaleSettings => {
    const trimAll = (labels: string[]) => labels.map((label) => label.trim())
    const translations = Object.entries(languages)
        .map(([language, labels]) => [language, trimAll(labels)] as const)
        .filter(([, labels]) => labels.some(Boolean))
    return {
        ...scale,
        labels: trimAll(labels),
        ...(translations.length > 0 && {
            languages: Object.fromEntries(translations),
        }),
    }
}
