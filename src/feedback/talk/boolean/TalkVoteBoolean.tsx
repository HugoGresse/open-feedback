import { GridItem } from '../../layout/Grid.tsx'
import { BooleanVoteButton } from './BooleanVoteButton.tsx'
import type { VoteItem } from '../../../core/models'
import styles from './TalkVoteBoolean.module.css'

interface TalkVoteBooleanProps {
    voteItem: VoteItem
    isSelected: boolean
    /** Number of votes. */
    voteResult?: number
    onVoteChange: (voteItem: VoteItem) => void
    chipColors?: string[]
}

export const TalkVoteBoolean = ({
    voteItem,
    isSelected,
    voteResult,
    onVoteChange,
    chipColors,
}: TalkVoteBooleanProps) => {
    return (
        <GridItem
            columns={6}
            tabletColumns={4}
            desktopColumns={3}
            className={styles.item}
            aria-label={voteItem.name ?? undefined}
            data-testid="VoteItem"
        >
            <BooleanVoteButton
                name={voteItem.name}
                isSelected={isSelected}
                chipColors={chipColors}
                onClick={() => onVoteChange(voteItem)}
                voteResult={voteResult}
            />
        </GridItem>
    )
}
