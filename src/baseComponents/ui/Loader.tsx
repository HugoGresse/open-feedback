import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { classNames } from '../../utils/classNames'
import styles from './Loader.module.css'

export const Spinner = ({
    label,
    style,
}: {
    label?: string
    style?: CSSProperties
}) => (
    <span
        className={styles.spinner}
        style={style}
        role="progressbar"
        aria-label={label}
    >
        <svg viewBox="22 22 44 44" aria-hidden="true">
            <circle
                cx="44"
                cy="44"
                r="20.2"
                fill="none"
                strokeWidth="3.6"
            ></circle>
        </svg>
    </span>
)

export interface LoaderProps {
    height?: string | number
    width?: string
    /** Of the spinner. */
    style?: CSSProperties
    maxWidth?: string
    /**
     * Fades in after 500 ms, so that a short load shows no loader. False
     * where it takes over the loader of index.html, already on screen.
     */
    appearDelayed?: boolean
}

export const Loader = ({
    height = '100vh',
    width = '100%',
    style,
    maxWidth,
    appearDelayed = true,
}: LoaderProps) => {
    const { t } = useTranslation()
    return (
        <div
            className={classNames(
                styles.loader,
                appearDelayed && styles.appearDelayed
            )}
            style={{ height, width, maxWidth }}
        >
            <Spinner style={style} label={t('common.loading')} />
        </div>
    )
}
