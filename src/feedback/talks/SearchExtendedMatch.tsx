import { useTranslation } from 'react-i18next'
import { Grid } from '../layout/Grid.tsx'
import { Text } from '../../baseComponents/ui/Text.tsx'
import { TalksItem } from './TalksItem.tsx'
import type { Talk, Vote } from '../../core/models'
import styles from './SearchExtendedMatch.module.css'

interface SearchExtendedMatchProps {
    talks: Talk[]
    /** The user votes keyed by talk id. */
    userTalkVote: Record<string, Vote>
}

export const SearchExtendedMatch = ({
    talks,
    userTalkVote,
}: SearchExtendedMatchProps) => {
    const { t } = useTranslation()

    if (talks.length === 0) {
        return null
    }

    return (
        <div className={styles.match}>
            <Text>{t('searchExtendedMatch')}</Text>

            <Grid className={styles.talks}>
                {talks.map((talk, key) => (
                    <TalksItem
                        key={key}
                        talk={talk}
                        userVote={userTalkVote[talk.id]}
                    />
                ))}
            </Grid>
        </div>
    )
}
