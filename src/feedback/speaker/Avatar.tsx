import { useState } from 'react'
import { PersonIcon } from '../../baseComponents/ui/Icon.tsx'
import { classNames } from '../../utils/classNames'
import styles from './Avatar.module.css'

interface AvatarProps {
    src?: string
    alt: string
    isSmall: boolean
}

export const Avatar = ({ src, alt, isSmall }: AvatarProps) => {
    const [failedSrc, setFailedSrc] = useState<string>()
    const isShown = !!src && src !== failedSrc

    return (
        <div
            className={classNames(
                styles.avatar,
                isSmall && styles.small,
                !isShown && styles.empty
            )}
        >
            {isShown ? (
                <img src={src} alt={alt} onError={() => setFailedSrc(src)} />
            ) : src ? (
                alt[0]
            ) : (
                <PersonIcon className={styles.person} />
            )}
        </div>
    )
}
