import { styled } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { textEllipsis } from '../../../utils/stringUtils'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { useTranslation } from 'react-i18next'
import { DateTime } from 'luxon'
import BlockIcon from '@mui/icons-material/Block'
import Box from '@mui/material/Box'
import { VOTE_STATUS_HIDDEN } from '../../../core/contants'
import type { ModerationTextVote } from './moderationActionTypes'

const DateText = styled(Typography)({
    // Readable on the grey of the comment
    color: '#616161',
})

const Content = styled('div')({
    textOverflow: 'ellipsis',
    overflow: 'hidden',
})

export interface TextVoteItemProps {
    vote: ModerationTextVote
    onVoteExpandClick: (vote: ModerationTextVote) => void
    /** Missing when the user can only read the comments. */
    onVoteHideClick?: (vote: ModerationTextVote) => void
}

export const TextVoteItem = ({
    vote,
    onVoteExpandClick,
    onVoteHideClick,
}: TextVoteItemProps) => {
    const { t } = useTranslation()

    const [text, isCutted] = textEllipsis(vote.text, 140)

    return (
        <Content>
            <DateText>
                {vote.updatedAt &&
                    DateTime.fromJSDate(vote.updatedAt.toDate()).toLocaleString(
                        {
                            weekday: 'long',
                            month: 'long',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: 'numeric',
                        }
                    )}
            </DateText>
            <Typography>
                {text}
                {isCutted && (
                    <OFButton
                        onClick={() => onVoteExpandClick(vote)}
                        style={{
                            design: 'text',
                            type: 'small',
                        }}
                    >
                        {t('moderation.readMore')}
                    </OFButton>
                )}
            </Typography>
            {onVoteHideClick && (
                <Box sx={{ textAlign: 'right', marginTop: 1 }}>
                    <OFButton
                        onClick={() => onVoteHideClick(vote)}
                        style={{
                            design: 'text',
                        }}
                    >
                        <BlockIcon />
                        {vote.status === VOTE_STATUS_HIDDEN
                            ? t('moderation.unhideDialogConfirm')
                            : t('moderation.hide')}
                    </OFButton>
                </Box>
            )}
        </Content>
    )
}
