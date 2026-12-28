import { type ReactNode, useRef } from 'react'
import { classNames } from '../../../utils/classNames'
import { isPointerClick } from '../../../utils/isPointerClick'
import styles from './ScaleOption.module.css'

/** The second tap of a double tap comes sooner than this. */
const DOUBLE_TAP_MS = 500

export interface ScaleOptionProps {
    /** Groups the options of a scale: the browser selects one of them. */
    groupName: string
    /** What a screen reader says. */
    label: string
    isSelected: boolean
    /** `isKeyboard` while the arrow keys go through the options. */
    onSelect: (isKeyboard: boolean) => void
    onRemove: () => void
    className?: string
    children?: ReactNode
}

/** A radio button that looks like a vote button, and removes its own choice. */
export const ScaleOption = ({
    groupName,
    label,
    isSelected,
    onSelect,
    onRemove,
    className,
    children,
}: ScaleOptionProps) => {
    const selectedAt = useRef(-DOUBLE_TAP_MS)

    return (
        <label
            className={classNames(
                styles.option,
                isSelected && styles.selected,
                className
            )}
        >
            <input
                type="radio"
                name={groupName}
                className={styles.input}
                aria-label={label}
                checked={isSelected}
                onChange={({ timeStamp, nativeEvent }) => {
                    selectedAt.current = timeStamp
                    // The click of an arrow key has no click count
                    onSelect((nativeEvent as UIEvent).detail === 0)
                }}
                onClick={(event) => {
                    const isDoubleTap =
                        event.timeStamp - selectedAt.current < DOUBLE_TAP_MS
                    if (isSelected && !isDoubleTap && isPointerClick(event)) {
                        onRemove()
                    }
                }}
            />
            {children}
        </label>
    )
}
