import { TalksItem } from './TalksItem.tsx'
import { Grid } from '../layout/Grid.tsx'
import { Text } from '../../baseComponents/ui/Text.tsx'
import type { Talk, Vote } from '../../core/models'
import styles from './TalksList.module.css'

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
            <Text variant="h3" as="h2" className={styles.track}>
                {track.track}
            </Text>

            <Grid>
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
