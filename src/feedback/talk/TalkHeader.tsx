import { SpeakerList } from '../speaker/SpeakerList.tsx'
import { Text } from '../../baseComponents/ui/Text.tsx'
import { useQuery } from '../../utils/useQuery'
import { useAppSelector } from '../../store'
import {
    getProjectSelector,
    isFullDatesDisplayedSelector,
} from '../project/projectSelectors'
import { QRCodeButton } from '../../baseComponents/QRCodeButton'
import type { Speaker, Talk } from '../../core/models'
import { formatTalkDateTime } from './formatTalkDateTime'
import styles from './TalkHeader.module.css'

interface TalkHeaderProps {
    talk: Talk
    speakers: Speaker[]
}

export const TalkHeader = ({ talk, speakers }: TalkHeaderProps) => {
    // The talk page is only rendered once the project is loaded
    const project = useAppSelector(getProjectSelector)!
    const hideHeader = useQuery().get('hideHeader')
    const displayFullDates = useAppSelector(isFullDatesDisplayedSelector)

    if (hideHeader && hideHeader === 'true') {
        return (
            <>
                <Text variant="h2" visuallyHidden>
                    {talk.title}
                </Text>
                <div className={styles.hidden} />
            </>
        )
    }

    return (
        <div className={styles.header}>
            <div>
                <Text variant="h2" className={styles.title}>
                    {talk.title}
                    <span className={styles.tags}>
                        {talk.tags &&
                            talk.tags.map((tag, key) => (
                                <span key={key}>#{tag} </span>
                            ))}
                    </span>
                </Text>
                <div className={styles.dateTime}>
                    {formatTalkDateTime(
                        talk.startTime,
                        talk.endTime,
                        displayFullDates
                    )}
                </div>
                <SpeakerList speakers={speakers} />
            </div>
            <QRCodeButton
                url={document.location.href}
                fileName={talk.title.trim() + '-qr-code-openfeedback'}
                logo={project.logoSmall}
                eventColor={
                    project.chipColors ? project.chipColors[0] : undefined
                }
            />
        </div>
    )
}
