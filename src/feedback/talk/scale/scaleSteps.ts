import {
    SCALE_NOT_APPLICABLE,
    type ScaleSettings,
    type ScaleValue,
} from '../../../../functions/src/helpers/scaleVotes'

export interface ScaleStep {
    /** From 1. */
    value: number
    label: string
    /** What stands for the label when there is no room for it. */
    symbol: string
}

const getPaceSymbol = (distanceToMiddle: number) =>
    distanceToMiddle === 0
        ? '●'
        : (distanceToMiddle < 0 ? '‹' : '›').repeat(Math.abs(distanceToMiddle))

/**
 * A rating has numbers. A scale which is best in its middle has arrows instead:
 * a number would tell that the last step is the best one.
 */
export const getScaleSteps = ({ labels, best }: ScaleSettings): ScaleStep[] => {
    const middle = Math.floor(labels.length / 2)
    return labels.map((label, index) => ({
        value: index + 1,
        label,
        symbol:
            best === 'middle' ? getPaceSymbol(index - middle) : `${index + 1}`,
    }))
}

/** Whether the scale has this choice: an answer outlives the N/A it was. */
export const hasChoice = (
    { labels, notApplicable }: ScaleSettings,
    value: ScaleValue | undefined
): boolean =>
    value === SCALE_NOT_APPLICABLE
        ? !!notApplicable
        : value !== undefined && value <= labels.length
