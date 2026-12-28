import { type CSSProperties, type KeyboardEvent, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
    getScaleResult,
    SCALE_NOT_APPLICABLE,
    type ScaleCounts,
    type ScaleSettings,
    type ScaleValue,
} from '../../../../functions/src/helpers/scaleVotes'
import { Button } from '../../../baseComponents/ui/Button.tsx'
import { Text } from '../../../baseComponents/ui/Text.tsx'
import { classNames } from '../../../utils/classNames'
import { VoteButtonBackground } from '../components/VoteButtonBackground.tsx'
import { ScaleOption } from './ScaleOption.tsx'
import { ScaleSymbol } from './ScaleSymbol.tsx'
import { getScaleSteps, hasChoice, type ScaleStep } from './scaleSteps'
import styles from './ScaleVote.module.css'
import { useScaleSummary } from './useScaleSummary'

/** Up to this number of steps, the labels fit side by side on a phone. */
const MAX_LABELS_IN_A_ROW = 3

export interface ScaleVoteProps {
    name: string | null
    scale: ScaleSettings
    /** The answer of the user. */
    value?: ScaleValue
    /** The votes of everyone, undefined while there are none to show. */
    votes?: ScaleCounts
    /** Hex colors without `#`, the project chip colors. */
    chipColors?: string[]
    /** `isKeyboard` while the arrow keys go through the steps. */
    onChange: (value: ScaleValue | null, isKeyboard?: boolean) => void
}

/** A scale as attendees see it, without the grid layout. */
export const ScaleVote = ({
    name,
    scale,
    value,
    votes,
    chipColors,
    onChange,
}: ScaleVoteProps) => {
    const { t } = useTranslation()
    const id = useId()
    const optionsRef = useRef<HTMLDivElement>(null)
    const steps = getScaleSteps(scale)
    const middle = Math.floor(steps.length / 2)
    const isPace = scale.best === 'middle'
    const isList = !!scale.showLabels && steps.length > MAX_LABELS_IN_A_ROW
    const isLabelRow = !!scale.showLabels && !isList
    const answer = hasChoice(scale, value) ? value : undefined
    const { counts, notApplicable, total } = getScaleResult(votes, steps.length)
    const hasResult = total + (scale.notApplicable ? notApplicable : 0) > 0
    const summary = useScaleSummary({ scale, value: answer, votes })

    const getOptionProps = (optionValue: ScaleValue) => ({
        groupName: id,
        isSelected: answer === optionValue,
        onSelect: (isKeyboard: boolean) => onChange(optionValue, isKeyboard),
        onRemove: () => onChange(null),
    })
    const getStepLabel = ({ value: step, label }: ScaleStep) =>
        isPace
            ? label
            : t('scale.stepOfTotal', { step, total: steps.length, label })

    const removeAnswer = () => {
        // The button leaves with the answer: keeps the focus in the scale
        optionsRef.current
            ?.querySelector<HTMLInputElement>('input:checked')
            ?.focus()
        onChange(null)
    }
    const onKeyDown = ({ key }: KeyboardEvent) => {
        if (answer !== undefined && (key === 'Delete' || key === 'Backspace')) {
            removeAnswer()
        }
    }

    return (
        <div
            ref={optionsRef}
            role="radiogroup"
            aria-labelledby={`${id}-name`}
            className={styles.scale}
            onKeyDown={onKeyDown}
        >
            <Text
                id={`${id}-name`}
                variant="h6"
                as="h3"
                className={styles.name}
            >
                {name}
            </Text>
            <div className={isList ? styles.list : styles.row}>
                {steps.map((step, index) => (
                    <ScaleOption
                        key={step.value}
                        {...getOptionProps(step.value)}
                        label={getStepLabel(step)}
                        className={classNames(
                            isList && styles.line,
                            isLabelRow && styles.labelTile,
                            !isList && !isLabelRow && styles.tile
                        )}
                    >
                        {isList && (
                            <span className={styles.symbol} aria-hidden="true">
                                <ScaleSymbol {...step} />
                            </span>
                        )}
                        <span className={styles.label} aria-hidden="true">
                            {scale.showLabels ? (
                                step.label
                            ) : (
                                <ScaleSymbol {...step} />
                            )}
                        </span>
                        {hasResult && (
                            <span className={styles.count}>
                                {counts[index]}
                            </span>
                        )}
                        {isList ? (
                            <Bar
                                share={total > 0 ? counts[index] / total : 0}
                                color={chipColors?.[0]}
                            />
                        ) : (
                            <VoteButtonBackground
                                colors={chipColors}
                                count={counts[index]}
                            />
                        )}
                    </ScaleOption>
                ))}
            </div>
            {!scale.showLabels && (
                <div className={styles.ends} aria-hidden="true">
                    <span>{steps[0].label}</span>
                    {isPace && <span>{steps[middle].label}</span>}
                    <span>{steps[steps.length - 1].label}</span>
                </div>
            )}
            <div className={styles.footer}>
                <span className={styles.summary}>{summary}</span>
                {answer !== undefined && (
                    <Button onClick={removeAnswer}>{t('scale.remove')}</Button>
                )}
                {scale.notApplicable && (
                    <ScaleOption
                        {...getOptionProps(SCALE_NOT_APPLICABLE)}
                        label={t('scale.notApplicableLong')}
                        className={styles.notApplicable}
                    >
                        <span aria-hidden="true">
                            {t('scale.notApplicable')}
                        </span>
                        {notApplicable > 0 && (
                            <span className={styles.notApplicableCount}>
                                {notApplicable}
                            </span>
                        )}
                    </ScaleOption>
                )}
            </div>
        </div>
    )
}

const Bar = ({ share, color }: { share: number; color?: string }) => {
    const style: CSSProperties = {
        width: `${share * 100}%`,
        ...(color && { backgroundColor: `#${color}` }),
    }
    return <span className={styles.bar} style={style} />
}
