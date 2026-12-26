import { Link } from 'wouter'
import { getSpeakersListSelector } from '../../core/speakers/speakerSelectors'
import { SpeakerList } from '../speaker/SpeakerList.tsx'
import { getDateFromStartTime } from '../../core/talks/talksUtils'
import { getProjectIdSelector } from '../project/projectSelectors'
import { GridItem } from '../layout/Grid.tsx'
import { Text } from '../../baseComponents/ui/Text.tsx'
import { classNames } from '../../utils/classNames'
import { useAppSelector } from '../../store'
import { useTranslation } from 'react-i18next'
import type { Talk, Vote } from '../../core/models'
import styles from './TalksItem.module.css'

interface TalksItemProps {
    talk: Talk
    /** A vote of the user on the talk. */
    userVote?: Vote
}

export const TalksItem = ({ talk, userVote }: TalksItemProps) => {
    const { t } = useTranslation()
    const speakersEntities = useAppSelector(getSpeakersListSelector)
    const currentProjectId = useAppSelector(getProjectIdSelector)

    const speakers =
        talk.speakers &&
        talk.speakers.map((speakerId) => speakersEntities[speakerId])
    const date = getDateFromStartTime(talk.startTime)
    return (
        <GridItem
            columns={12}
            tabletColumns={6}
            desktopColumns={4}
            className={classNames('talk', styles.item)}
        >
            <Link
                className={classNames(styles.card, userVote && styles.voted)}
                to={`/${currentProjectId}/${date}/${talk.id}`}
                title={t('talks.vote') + talk.title}
            >
                <Text className={styles.title}>{talk.title}</Text>
                {speakers && <SpeakerList speakers={speakers} size="small" />}
            </Link>
        </GridItem>
    )
}
