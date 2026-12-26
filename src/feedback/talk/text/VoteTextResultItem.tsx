import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Text } from '../../../baseComponents/ui/Text.tsx'
import { formatRelativeTime } from '../../../core/dates/relativeTime'
import { classNames } from '../../../utils/classNames'
import { VoteButton } from '../components/VoteButton.tsx'
import type { TextVoteResult } from '../core/getVoteResultSelectorSelector'
import { ReportCommentButton } from './report/ReportCommentButton.tsx'
import styles from './VoteTextResultItem.module.css'

interface VoteTextResultItemProps {
    vote: TextVoteResult
    isLast: boolean
    isSelected: boolean
    chipColors?: string[]
    onVoteChange: () => void
    onReport: () => void
    currentUserId: string
}

export const VoteTextResultItem = ({
    vote,
    isLast,
    isSelected,
    chipColors,
    onVoteChange,
    onReport,
    currentUserId,
}: VoteTextResultItemProps) => {
    const { t } = useTranslation()
    const textId = useId()
    const isVoteFromUser = vote.userId === currentUserId
    const voteCount = vote.plus === undefined ? 1 : vote.plus // vote.plus can be undefined for old projects

    return (
        <li className={styles.comment}>
            <VoteButton
                className={styles.voteButton}
                count={voteCount ?? 1}
                isSelected={isSelected}
                chipColors={chipColors}
                onClick={onVoteChange}
            >
                {voteCount} {voteCount > 1 ? 'votes' : 'vote'}
            </VoteButton>
            <div className={styles.content}>
                <div className={styles.header}>
                    <p className={styles.date}>
                        {/* A second back: "1 second ago", never "in 0 seconds" */}
                        {formatRelativeTime(
                            new Date(vote.updatedAt.getTime() - 1000)
                        )}
                        {isVoteFromUser ? ', ' + t('vote.yourVote') : ''}
                    </p>
                    {/* No user id until the voter is signed in */}
                    {currentUserId && !isVoteFromUser && (
                        <ReportCommentButton
                            onClick={onReport}
                            describedBy={textId}
                        />
                    )}
                </div>
                <Text
                    id={textId}
                    className={classNames(styles.text, isLast && styles.last)}
                >
                    {vote.text}
                </Text>
            </div>
        </li>
    )
}
