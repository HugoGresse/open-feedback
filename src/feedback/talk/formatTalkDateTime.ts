import { DateTime, type DateTimeFormatOptions } from 'luxon'
import { toEventDateTime } from '../../core/talks/talksUtils'

const DATE_FORMAT: DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
}

const DATE_FORMAT_LONG: DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
}

const parse = (iso: string | null | undefined) => {
    if (!iso) {
        return null
    }
    const dateTime = toEventDateTime(iso)
    return dateTime.isValid ? dateTime : null
}

/**
 * " (UTC+2)" when the event's clock differs from the viewer's at that time,
 * so a remote viewer does not take the event's 9:00 for their own.
 */
const zoneLabel = (dateTime: DateTime) =>
    dateTime.offset === dateTime.toLocal().offset
        ? ''
        : ` (${dateTime.offsetNameShort})`

/**
 * The talk page's "Friday, June 28 / 9:00 AM - 9:50 AM", in the event's time
 * zone (see toEventDateTime), so it names the day the talk list files the talk
 * under, followed by the event's offset when the viewer's differs. Empty
 * without a readable start time; no end part without a readable end time.
 */
export const formatTalkDateTime = (
    startTimeISO: string | null | undefined,
    endTimeISO: string | null | undefined,
    displayFullDates = false
) => {
    const startTime = parse(startTimeISO)
    if (!startTime) {
        return ''
    }
    const endTime = parse(endTimeISO)

    const startDate = startTime.toLocaleString(
        displayFullDates ? DATE_FORMAT_LONG : DATE_FORMAT
    )
    const startHour = startTime.toLocaleString(DateTime.TIME_SIMPLE)
    const endHour = endTime
        ? ' - ' + endTime.toLocaleString(DateTime.TIME_SIMPLE)
        : ''

    return `${startDate} / ${startHour}${endHour}${zoneLabel(startTime)}`
}
