import { OFListItem } from '../../baseComponents/layouts/OFListItem.tsx'
import Grid from '@mui/material/Grid'
import { styled } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { TalkListItemSpeakerList } from '../talks/TalkListItemSpeakerList.tsx'
import { TextVoteList } from './TextVoteList.tsx'
import { VOTE_STATUS_ACTIVE, VOTE_STATUS_HIDDEN } from '../../../core/contants'
import { CollapsePanel } from '../../baseComponents/layouts/CollapsePanel.tsx'
import { useTranslation } from 'react-i18next'
import type { SpeakersMap, Talk } from '../../../core/models'
import type { TextVoteListProps } from './TextVoteList.tsx'
import type { ModerationTextVote } from './moderationActionTypes'

const HeaderCell = styled(Grid)({
    paddingBottom: 16,
})

const Title = styled(Typography)<{ component: 'h2' }>({
    wordBreak: 'break-word',
    fontWeight: 'bold',
    lineHeight: '40px',
})

export interface TalkListItemProps {
    talk: Talk
    speakers: SpeakersMap
    votes: ModerationTextVote[]
    onSpeakerClicked: (speakerName: string) => void
    onVoteExpandClick: TextVoteListProps['onVoteExpandClick']
    onVoteHideClick?: TextVoteListProps['onVoteHideClick']
}

export const TalkListItem = ({
    talk,
    speakers,
    votes,
    onSpeakerClicked,
    onVoteExpandClick,
    onVoteHideClick,
}: TalkListItemProps) => {
    const { t } = useTranslation()

    const activeVotes = votes.filter(
        (vote) => vote.status === VOTE_STATUS_ACTIVE
    )
    const hiddenVotes = votes.filter(
        (vote) => vote.status === VOTE_STATUS_HIDDEN
    )

    return (
        <OFListItem>
            <HeaderCell size={{ xs: 12, sm: 8 }}>
                <Title variant="h6" component="h2">
                    {talk.title}
                </Title>
            </HeaderCell>
            <HeaderCell size={{ xs: 12, sm: 4 }}>
                <TalkListItemSpeakerList
                    speakersIds={talk.speakers}
                    speakers={speakers}
                    onSpeakerClicked={onSpeakerClicked}
                />
            </HeaderCell>
            <Grid size={12}>
                <TextVoteList
                    textVotes={activeVotes}
                    onVoteHideClick={onVoteHideClick}
                    onVoteExpandClick={onVoteExpandClick}
                />
            </Grid>
            {hiddenVotes.length > 0 && (
                <Grid size={12}>
                    <CollapsePanel buttonText={t('moderation.hidden')}>
                        <TextVoteList
                            textVotes={hiddenVotes}
                            onVoteHideClick={onVoteHideClick}
                            onVoteExpandClick={onVoteExpandClick}
                        />
                    </CollapsePanel>
                </Grid>
            )}
        </OFListItem>
    )
}
