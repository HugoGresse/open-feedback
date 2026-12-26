import { VoteButton } from '../components/VoteButton.tsx'
import styles from './BooleanVoteButton.module.css'

interface BooleanVoteButtonProps {
    name: string | null
    isSelected: boolean
    /** Number of votes. */
    voteResult?: number
    onClick: () => void
    /** Hex colors without `#`, the project chip colors. */
    chipColors?: string[]
}

/** A boolean vote as attendees see it, without the grid layout. */
export const BooleanVoteButton = ({
    name,
    isSelected,
    voteResult,
    onClick,
    chipColors,
}: BooleanVoteButtonProps) => {
    const hasVotes = voteResult !== undefined && voteResult > 0

    return (
        <VoteButton
            isSelected={isSelected}
            chipColors={chipColors}
            onClick={onClick}
            count={voteResult}
        >
            <span className={styles.title}>{name}</span>
            {hasVotes && (
                <span className={styles.result}>
                    {voteResult} {voteResult > 1 ? 'votes' : 'vote'}
                </span>
            )}
        </VoteButton>
    )
}
