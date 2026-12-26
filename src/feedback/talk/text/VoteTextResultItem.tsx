import { useId } from 'react'
import { styled } from '@mui/material/styles'
import { formatRelativeTime } from '../../../core/dates/relativeTime'
import Typography from '@mui/material/Typography'
import { VoteButton } from '../components/VoteButton.tsx'
import { ReportCommentButton } from './report/ReportCommentButton.tsx'
import { useTranslation } from 'react-i18next'
import type { TextVoteResult } from '../core/getVoteResultSelectorSelector'

const Container = styled('li')(({ theme }) => ({
    display: 'flex',
    marginTop: theme.spacing(2),
}))

const ResultVoteButton = styled(VoteButton)(({ theme }) => ({
    width: '80px !important',
    height: '80px !important',
    float: 'left',
    marginRight: theme.spacing(2),
}))

const Right = styled('div')({
    flexDirection: 'row',
    flex: 1,
})

const Header = styled('div')({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 30,
})

const DateText = styled('p')(({ theme }) => ({
    color: theme.palette.textDimmed,
    fontSize: 14,
    margin: 0,
}))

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
        <Container>
            <ResultVoteButton
                count={voteCount ?? 1}
                isSelected={isSelected}
                chipColors={chipColors}
                onClick={onVoteChange}
            >
                {voteCount} {voteCount > 1 ? 'votes' : 'vote'}
            </ResultVoteButton>
            <Right>
                <Header>
                    <DateText>
                        {/* A second back: "1 second ago", never "in 0 seconds" */}
                        {formatRelativeTime(
                            new Date(vote.updatedAt.getTime() - 1000)
                        )}
                        {isVoteFromUser ? ', ' + t('vote.yourVote') : ''}
                    </DateText>
                    {/* No user id until the voter is signed in */}
                    {currentUserId && !isVoteFromUser && (
                        <ReportCommentButton
                            onClick={onReport}
                            describedBy={textId}
                        />
                    )}
                </Header>
                <Typography
                    id={textId}
                    sx={(theme) => ({
                        borderBottom: isLast
                            ? undefined
                            : `1px solid ${theme.palette.paperBorder}`,
                        paddingBottom: '15px',
                        marginTop: '10px',
                        wordBreak: 'break-word',
                        whiteSpace: 'pre-wrap',
                    })}
                    color="textPrimary"
                >
                    {vote.text}
                </Typography>
            </Right>
        </Container>
    )
}
