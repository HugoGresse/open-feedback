// Shared with the feedback app and the admin, so it must not import anything
// from firebase.

export const SCALE_NOT_APPLICABLE = 'na'
/** Same limit as isScaleValue in config/firestore.rules */
export const SCALE_MAX_STEPS = 7

/** The chosen step, from 1 (the first label). */
export type ScaleValue = number | typeof SCALE_NOT_APPLICABLE

/** The number of votes by chosen value, `{ "1": 3, "4": 12, "na": 1 }`. */
export type ScaleCounts = Record<string, number>

export interface ScaleSettings {
    /** One label per step, their number is the number of steps. */
    labels: string[]
    /** Translated labels by language code, empty where not translated. */
    languages?: Record<string, string[]>
    /**
     * Which step is the best: the last one of a rating (very good), or the
     * middle one of a pace (just right), where an average would mean nothing.
     */
    best: 'high' | 'middle'
    /** One line per step, with its label, instead of one row of steps. */
    showLabels?: boolean
    notApplicable?: boolean
}

export interface ScaleResult {
    /** The number of votes of each step, in order. */
    counts: number[]
    notApplicable: number
    /** The votes on a step, without the "not applicable" ones. */
    total: number
    /** From 1 to the number of steps, null without votes. */
    average: number | null
    /** Share of the votes on the middle step, from 0 to 1, null without votes. */
    middleShare: number | null
}

export const isScaleValue = (value: unknown): value is ScaleValue =>
    value === SCALE_NOT_APPLICABLE ||
    (Number.isInteger(value) &&
        (value as number) >= 1 &&
        (value as number) <= SCALE_MAX_STEPS)

/**
 * Tells the counts of a scale from the comments of a text item, both stored as
 * maps in the vote results: a comment is an object, even a deleted one.
 */
export const isScaleCounts = (value: unknown): value is ScaleCounts => {
    if (typeof value !== 'object' || value === null) {
        return false
    }
    const counts = Object.values(value)
    return (
        counts.length > 0 && counts.every((count) => typeof count === 'number')
    )
}

const getCount = (counts: ScaleCounts | undefined, value: ScaleValue): number =>
    Math.max(counts?.[value] ?? 0, 0)

export const getScaleResult = (
    votes: unknown,
    stepCount: number
): ScaleResult => {
    const voteCounts = isScaleCounts(votes) ? votes : undefined
    const counts = Array.from({ length: stepCount }, (_, index) =>
        getCount(voteCounts, index + 1)
    )
    const total = counts.reduce((sum, count) => sum + count, 0)
    const sum = counts.reduce(
        (sum, count, index) => sum + count * (index + 1),
        0
    )
    return {
        counts,
        notApplicable: getCount(voteCounts, SCALE_NOT_APPLICABLE),
        total,
        average: total > 0 ? sum / total : null,
        middleShare:
            total > 0 ? counts[Math.floor(stepCount / 2)] / total : null,
    }
}

const round = (value: number | null, factor: number) =>
    value === null ? null : Math.round(value * factor) / factor

/**
 * The columns of a scale in an export, one row per talk: its result, then the
 * votes of each step. The number of the step keeps two same labels apart.
 */
export const toScaleColumns = (
    name: string,
    { labels, best, notApplicable }: ScaleSettings,
    votes: unknown
): [column: string, value: number | null][] => {
    const result = getScaleResult(votes, labels.length)
    const middleLabel = labels[Math.floor(labels.length / 2)]
    return [
        best === 'middle'
            ? [
                  `${name} (% ${middleLabel})`,
                  round(result.middleShare && result.middleShare * 100, 10),
              ]
            : [`${name} (average)`, round(result.average, 100)],
        ...labels.map((label, index): [string, number] => [
            `${name}: ${index + 1} ${label}`,
            result.counts[index],
        ]),
        ...(notApplicable
            ? [[`${name}: N/A`, result.notApplicable] as [string, number]]
            : []),
    ]
}
