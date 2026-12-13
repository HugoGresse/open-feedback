import { COLORS } from '../../constants/colors'
import { useTranslation } from 'react-i18next'
import { TALK_NO_DATE } from '../../core/talks/talksUtils'
import {
    formatEventDateTime,
    parseEventDateTime,
} from '../../core/dates/eventDateTime'
import { Link } from 'wouter'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import { styled, useTheme } from '@mui/material'
import type { ReactNode } from 'react'

const DateLink = styled(Link)({
    padding: 10,
    color: 'inherit',
    display: 'block',
})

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
    const theme = useTheme()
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
        <Box
            sx={{
                transition: 'all 120ms ease-in-out',
                color: isSelected
                    ? theme.palette.text.primary
                    : theme.palette.text.secondary,
                borderBottom: `2px ${
                    isSelected
                        ? COLORS.RED_ORANGE
                        : theme.palette.pageBackground
                } solid`,
                '&:hover': {
                    color: COLORS.RED_ORANGE,
                },
            }}
        >
            <DateLink to={`${url}`} title={t('talks.date') + label}>
                {label}
            </DateLink>
        </Box>
    )
}

interface TalkDateMenuItemBlankProps {
    children?: ReactNode
}

export const TalkDateMenuItemBlank = ({
    children,
}: TalkDateMenuItemBlankProps) => {
    return (
        <Typography
            sx={{
                padding: '10px',
                fontSize: 25,
                lineHeight: '0.6em',
            }}
        >
            {children}
        </Typography>
    )
}
