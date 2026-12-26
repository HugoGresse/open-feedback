import { useTranslation } from 'react-i18next'
import { TALK_NO_DATE } from '../../core/talks/talksUtils'
import {
    formatEventDateTime,
    parseEventDateTime,
} from '../../core/dates/eventDateTime'
import { Link } from 'wouter'
import type { ReactNode } from 'react'
import { Text } from '../../baseComponents/ui/Text.tsx'
import { classNames } from '../../utils/classNames'
import styles from './TalkDateMenuItem.module.css'

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
}
const DATE_FORMAT_LONG: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
}

interface TalkDateMenuItemProps {
    /** yyyy-MM-dd or TALK_NO_DATE */
    date: string
    url: string
    isSelected: boolean
    noDateLabel: string
    displayFullDates?: boolean
}

export const TalkDateMenuItem = ({
    date,
    url,
    isSelected,
    noDateLabel,
    displayFullDates,
}: TalkDateMenuItemProps) => {
    const { t } = useTranslation()

    const getDateLabel = (date: string) => {
        const day = date !== TALK_NO_DATE ? parseEventDateTime(date) : null
        if (day) {
            return formatEventDateTime(
                day,
                displayFullDates ? DATE_FORMAT_LONG : DATE_FORMAT
            )
        }
        return noDateLabel
    }

    const label = getDateLabel(date)

    return (
        <div className={classNames(styles.date, isSelected && styles.selected)}>
            <Link
                className={styles.link}
                to={url}
                title={t('talks.date') + label}
                aria-current={isSelected ? 'page' : undefined}
            >
                {label}
            </Link>
        </div>
    )
}

interface TalkDateMenuItemBlankProps {
    children?: ReactNode
}

export const TalkDateMenuItemBlank = ({
    children,
}: TalkDateMenuItemBlankProps) => {
    return (
        <Text color="inherit" className={styles.blank}>
            {children}
        </Text>
    )
}
