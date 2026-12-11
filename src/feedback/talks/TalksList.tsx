import { TalksItem } from './TalksItem.tsx'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'
import type { Talk, Vote } from '../../core/models'

/** Talks of one track. */
export interface TrackTalks {
    track: string
    talks: Talk[]
}

interface TalksListProps {
    talks: TrackTalks[]
    /** The user votes keyed by talk id. */
    userTalkVote: Record<string, Vote>
}

export const TalksList = ({ talks, userTalkVote }: TalksListProps) => {
    return talks.map((track, key) => (
        <div key={key}>
            <Typography
                color="textPrimary"
                component="h2"
                variant="h3"
                sx={{ marginTop: '40px', marginBottom: '30px' }}
            >
                {track.track}
            </Typography>

            <Grid container spacing={2}>
                {track.talks.map((talk, key) => (
                    <TalksItem
                        key={key}
                        talk={talk}
                        userVote={userTalkVote[talk.id]}
                    />
                ))}
            </Grid>
        </div>
    ))
}
