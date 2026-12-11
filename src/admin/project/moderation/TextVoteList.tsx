import Grid from '@mui/material/Grid'
import { styled } from '@mui/material/styles'
import { TextVoteItem, type TextVoteItemProps } from './TextVoteItem.tsx'
import type { ModerationTextVote } from './moderationActionTypes'

const Container = styled('div')({
    background: '#DDD',
    borderRadius: 10,
    padding: '13px 16px',
    wordBreak: 'break-word',
    height: '100%',
    boxSizing: 'border-box',
})

export interface TextVoteListProps {
    textVotes?: ModerationTextVote[]
    onVoteHideClick: TextVoteItemProps['onVoteHideClick']
    onVoteExpandClick: TextVoteItemProps['onVoteExpandClick']
}

export const TextVoteList = ({
    textVotes,
    onVoteHideClick,
    onVoteExpandClick,
}: TextVoteListProps) => {
    return (
        <Grid container spacing={2} component="ul">
            {textVotes &&
                textVotes.map((vote) => (
                    <Grid
                        item
                        key={vote.voteId}
                        xs={12}
                        sm={6}
                        md={4}
                        component="li"
                    >
                        <Container>
                            <TextVoteItem
                                vote={vote}
                                onVoteExpandClick={onVoteExpandClick}
                                onVoteHideClick={onVoteHideClick}
                            />
                        </Container>
                    </Grid>
                ))}
        </Grid>
    )
}
