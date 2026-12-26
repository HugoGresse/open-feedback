import type { ReactNode } from 'react'
import { classNames } from '../../../utils/classNames'
import { VoteButtonBackground } from './VoteButtonBackground.tsx'
import styles from './VoteButton.module.css'

interface VoteButtonProps {
    isSelected: boolean
    chipColors?: string[]
    onClick: () => void
    count?: number
    children?: ReactNode
    className?: string
}

export const VoteButton = ({
    isSelected,
    chipColors,
    onClick,
    count,
    children,
    className,
}: VoteButtonProps) => {
    return (
        <button
            type="button"
            className={classNames(
                styles.button,
                isSelected && styles.selected,
                className
            )}
            aria-pressed={isSelected}
            onClick={onClick}
        >
            {children}
            <VoteButtonBackground colors={chipColors} count={count} />
        </button>
    )
}
