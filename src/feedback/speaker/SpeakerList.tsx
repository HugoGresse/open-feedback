import { useTranslation } from 'react-i18next'
import { SpeakerItem } from './SpeakerItem.tsx'
import { Text } from '../../baseComponents/ui/Text.tsx'
import { classNames } from '../../utils/classNames'
import type { Speaker } from '../../core/models'
import styles from './SpeakerList.module.css'

const MAX_DISPLAYED_SPEAKERS = 3
export const SIZE_SMALL = 'small'
export const SIZE_MEDIUM = 'medium'
export type SpeakerSize = typeof SIZE_SMALL | typeof SIZE_MEDIUM

interface SpeakerListProps {
    speakers: Speaker[]
    size?: SpeakerSize
}

export const SpeakerList = ({
    speakers,
    size = SIZE_MEDIUM,
}: SpeakerListProps) => {
    const isSmall = size === SIZE_SMALL
    const { t } = useTranslation()
    const displayedSpeakers = isSmall
        ? speakers.slice(0, MAX_DISPLAYED_SPEAKERS)
        : speakers
    const exceedingSpeakersCount = speakers.length - displayedSpeakers.length
    const exceedingMessage =
        exceedingSpeakersCount > 1 ? t('speakers') : t('speaker')

    return (
        <div className={classNames(styles.speakers, isSmall && styles.small)}>
            {displayedSpeakers.map((speaker, key) => (
                <SpeakerItem key={key} {...speaker} size={size} />
            ))}
            {exceedingSpeakersCount > 0 && (
                <Text color="inherit" className={styles.exceeding}>
                    + {exceedingSpeakersCount} {exceedingMessage}
                </Text>
            )}
        </div>
    )
}
