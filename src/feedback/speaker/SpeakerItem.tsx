import { useTranslation } from 'react-i18next'
import { Text } from '../../baseComponents/ui/Text.tsx'
import { classNames } from '../../utils/classNames'
import { Avatar } from './Avatar.tsx'
import { SIZE_SMALL, type SpeakerSize } from './SpeakerList.tsx'
import styles from './SpeakerItem.module.css'

interface SpeakerItemProps {
    name: string
    photoUrl?: string
    socialProfil?: string
    size: SpeakerSize
}

export const SpeakerItem = ({
    name,
    photoUrl,
    socialProfil,
    size,
}: SpeakerItemProps) => {
    const { t } = useTranslation()
    const isSmall = size === SIZE_SMALL

    const content = (
        <>
            <Avatar
                src={photoUrl}
                alt={`${t('speakerAvatar')} ${name}`}
                isSmall={isSmall}
            />
            <Text className={isSmall ? styles.smallName : styles.name}>
                {name}
            </Text>
        </>
    )

    return !isSmall && socialProfil ? (
        <a
            className={classNames(styles.speaker, styles.link)}
            href={socialProfil}
            target="_blank"
            rel="noopener"
            title={socialProfil}
        >
            {content}
        </a>
    ) : (
        <div className={classNames(styles.speaker, isSmall && styles.small)}>
            {content}
        </div>
    )
}
