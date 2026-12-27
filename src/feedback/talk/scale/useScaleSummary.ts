import { useTranslation } from 'react-i18next'
import {
    getScaleResult,
    type ScaleCounts,
    type ScaleSettings,
    type ScaleValue,
} from '../../../../functions/src/helpers/scaleVotes'

interface ScaleSummaryParams {
    scale: ScaleSettings
    value?: ScaleValue
    votes?: ScaleCounts
}

/**
 * What is written under a scale: the word of the answer when the steps only
 * have numbers, then the result, like "Good · 42 votes · average 3.5 / 5".
 */
export const useScaleSummary = ({
    scale: { labels, best, showLabels },
    value,
    votes,
}: ScaleSummaryParams): string => {
    const { t, i18n } = useTranslation()
    const { total, average, middleShare } = getScaleResult(votes, labels.length)

    const answer =
        !showLabels && typeof value === 'number' ? labels[value - 1] : undefined
    const result =
        best === 'middle'
            ? middleShare !== null &&
              t('scale.middleShare', {
                  percent: Math.round(middleShare * 100),
                  label: labels[Math.floor(labels.length / 2)],
              })
            : average !== null &&
              t('scale.average', {
                  average: average.toLocaleString(i18n.resolvedLanguage, {
                      maximumFractionDigits: 1,
                  }),
                  total: labels.length,
              })

    return [answer, total > 0 && t('scale.votes', { count: total }), result]
        .filter(Boolean)
        .join(' · ')
}
