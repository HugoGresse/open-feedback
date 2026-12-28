import type { ScaleStep } from './scaleSteps'
import styles from './ScaleSymbol.module.css'

const HEIGHT = 20
const ARROW_WIDTH = 7
const ARROW_GAP = 8
const STROKE_WIDTH = 3.5

/**
 * What stands for the label of a step when there is no room for it. Drawn, not
 * written: the arrows of Roboto are thin, and its bold is not bundled.
 */
export const ScaleSymbol = ({
    value,
    distanceToMiddle,
}: Omit<ScaleStep, 'label'>) => {
    if (distanceToMiddle === undefined) {
        return value
    }
    const arrowCount = Math.abs(distanceToMiddle)
    const width =
        ARROW_WIDTH + ARROW_GAP * Math.max(arrowCount - 1, 0) + STROKE_WIDTH
    const arrows = Array.from({ length: arrowCount }, (_, index) => {
        const x = STROKE_WIDTH / 2 + index * ARROW_GAP
        return distanceToMiddle < 0
            ? `M${x + ARROW_WIDTH} 3L${x} 10L${x + ARROW_WIDTH} 17`
            : `M${x} 3L${x + ARROW_WIDTH} 10L${x} 17`
    })
    return (
        <svg
            className={styles.symbol}
            viewBox={`0 0 ${width} ${HEIGHT}`}
            aria-hidden="true"
        >
            {arrowCount === 0 ? (
                <circle cx={width / 2} cy={HEIGHT / 2} r={width / 2} />
            ) : (
                <path d={arrows.join('')} strokeWidth={STROKE_WIDTH} />
            )}
        </svg>
    )
}
