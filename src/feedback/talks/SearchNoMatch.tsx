import { useAppSelector } from '../../store'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import {
    formatEventDateTime,
    parseEventDateTime,
} from '../../core/dates/eventDateTime'
import { getProjectSelectedDateSelector } from '../project/projectSelectors'
import { TALK_NO_DATE } from '../../core/talks/talksUtils'

interface SearchNoMatchProps {
    /** Some talks of other dates match the search. */
    otherMatch: boolean
}

/** yyyy-MM-dd as "Friday, June 28", empty when not a date. */
const formatDay = (date: string) => {
    const day = parseEventDateTime(date)
    return day
        ? formatEventDateTime(day, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
          })
        : ''
}

export const SearchNoMatch = ({ otherMatch }: SearchNoMatchProps) => {
    const { t } = useTranslation()
    const selectedDate = useAppSelector(getProjectSelectedDateSelector)
    // The :date of the URL: nothing for one that is not a date
    const day =
        otherMatch && selectedDate !== TALK_NO_DATE
            ? formatDay(selectedDate)
            : ''

    return (
        <Typography color="textPrimary">
            {t(otherMatch ? 'searchNoMatch' : 'searchNoMatchAtAll')}{' '}
            {day && `${day}.`}
        </Typography>
    )
}
