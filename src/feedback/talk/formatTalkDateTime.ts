import {
    type EventDateTime,
    formatEventDateTime,
    formatEventOffsetName,
    getViewerOffsetMinutes,
    parseEventDateTime,
} from '../../core/dates/eventDateTime'

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
}

const DATE_FORMAT_LONG: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
}

// luxon's TIME_SIMPLE. Not `minute: '2-digit'`: ICU then picks `H:mm`
// over `HH:mm` in 24-hour locales (fr: 9:05, not 09:05).
const TIME_FORMAT: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: 'numeric',
}

const parse = (iso: string | null | undefined) =>
    iso ? parseEventDateTime(iso) : null

/**
 * " (UTC+2)" when the event's clock differs from the viewer's at that time,
 * so a remote viewer does not take the event's 9:00 for their own.
 */
const zoneLabel = (dateTime: EventDateTime, locale?: string) =>
    dateTime.offsetMinutes === null ||
    dateTime.offsetMinutes ===
        getViewerOffsetMinutes(dateTime.epochMilliseconds)
        ? ''
        : ` (${formatEventOffsetName(dateTime, locale)})`

/**
 * The talk page's "Friday, June 28 / 9:00 AM - 9:50 AM", in the event's time
 * zone (see parseEventDateTime), so it names the day the talk list files the
 * talk under, followed by the event's offset when the viewer's differs. Empty
 * without a readable start time; no end part without a readable end time.
 * In the browser's locale unless one is given.
 */
export const formatTalkDateTime = (
    startTimeISO: string | null | undefined,
    endTimeISO: string | null | undefined,
    displayFullDates = false,
    locale?: string
) => {
    const startTime = parse(startTimeISO)
    if (!startTime) {
        return ''
    }
    const endTime = parse(endTimeISO)

    const startDate = formatEventDateTime(
        startTime,
        displayFullDates ? DATE_FORMAT_LONG : DATE_FORMAT,
        locale
    )
    const startHour = formatEventDateTime(startTime, TIME_FORMAT, locale)
    const endHour = endTime
        ? ' - ' + formatEventDateTime(endTime, TIME_FORMAT, locale)
        : ''

    return `${startDate} / ${startHour}${endHour}${zoneLabel(startTime, locale)}`
}
