/**
 * Talk date-times without a date library: the ISO 8601 strings the projects
 * store, read in the event's time zone and formatted with Intl.
 */

/** A talk date-time: an instant and the clock it is shown on. */
export interface EventDateTime {
    /** Milliseconds since the epoch. */
    epochMilliseconds: number
    /**
     * The event's UTC offset in minutes, from the ISO string (`+02:00`), or
     * null to show it on the viewer's clock (`Z` or no offset).
     */
    offsetMinutes: number | null
    /** The IANA zone of a `[Area/City]` suffix, which names the offset. */
    timeZone?: string
}

// yyyy, yyyy-MM, yyyy-MM-dd or yyyyMMdd
const DATE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?|(\d{2})(\d{2}))?$/
// HH, HH:mm, HH:mm:ss, HH:mm:ss.SSS (or without colons), then the offset
const TIME =
    /^(\d{2})(?::?(\d{2})(?::?(\d{2})(?:[.,](\d+))?)?)?(Z|[+-]\d{2}(?::?\d{2})?)?$/i
// The zone suffix Temporal and Java's ZonedDateTime write: `[Europe/Paris]`,
// with the zone names luxon read (no digits in the area)
const ZONE_SUFFIX = /\[([A-Za-z_+-]{1,256}(?:\/[A-Za-z0-9_+-]{1,256}){0,2})\]$/

const MINUTE = 60_000

const daysInMonth = (year: number, month: number) => {
    // Day 0 of the next month is the last day of this one
    const lastDay = new Date(0)
    lastDay.setUTCFullYear(year, month, 0)
    return lastDay.getUTCDate()
}

/** `+02:00`, `+0200` or `+02` in minutes, or null when out of range. */
const parseOffset = (offset: string) => {
    const sign = offset[0] === '-' ? -1 : 1
    const digits = offset.slice(1).replace(':', '')
    const hours = Number(digits.slice(0, 2))
    const minutes = Number(digits.slice(2) || 0)
    if (hours > 23 || minutes > 59) return null
    return sign * (hours * 60 + minutes)
}

/** The UTC offset in minutes of an IANA zone at that instant, null for an unknown zone. */
const getZoneOffsetMinutes = (timeZone: string, epochMilliseconds: number) => {
    let parts: Intl.DateTimeFormatPart[]
    try {
        parts = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hourCycle: 'h23',
            era: 'short',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
        }).formatToParts(epochMilliseconds)
    } catch {
        return null
    }
    const get = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((part) => part.type === type)?.value)
    // Year 0 is "1 BC"
    const isBC = parts.find((part) => part.type === 'era')?.value === 'BC'
    const wallClock = new Date(0)
    wallClock.setUTCFullYear(
        isBC ? 1 - get('year') : get('year'),
        get('month') - 1,
        get('day')
    )
    wallClock.setUTCHours(get('hour'), get('minute'), get('second'))
    const wholeSeconds = Math.floor(epochMilliseconds / 1000) * 1000
    return Math.round((wallClock.getTime() - wholeSeconds) / MINUTE)
}

/**
 * The instant a wall clock time (given as UTC fields) is in an IANA zone,
 * settled as luxon does: a time skipped by a daylight saving change moves
 * forward (02:30 → 03:30 in Paris on the last Sunday of March).
 */
const fromZoneWallClock = (
    wallClockAsUTC: number,
    timeZone: string
): EventDateTime | null => {
    const offsetAt = (instant: number) =>
        getZoneOffsetMinutes(timeZone, instant)
    const result = (offsetMinutes: number, instant: number) => ({
        epochMilliseconds: instant,
        offsetMinutes,
        timeZone,
    })
    const guess = offsetAt(wallClockAsUTC)
    if (guess === null) return null
    const first = wallClockAsUTC - guess * MINUTE
    const firstOffset = offsetAt(first) ?? guess
    if (firstOffset === guess) return result(guess, first)
    const second = first - (firstOffset - guess) * MINUTE
    const secondOffset = offsetAt(second) ?? firstOffset
    if (secondOffset === firstOffset) return result(firstOffset, second)
    // In a gap: the earlier offset gives the instant, the later one its clock
    return result(
        Math.max(firstOffset, secondOffset),
        wallClockAsUTC - Math.min(firstOffset, secondOffset) * MINUTE
    )
}

/**
 * Parses an ISO 8601 date-time in the event's time zone: the offset stored in
 * the string (e.g. `+02:00`), or its `[Area/City]` zone suffix, not the
 * viewer's zone. The talk list and the talk page both use it, so a talk is
 * listed under the day its page shows.
 *
 * A UTC time (`Z`) says nothing about the event's zone: JSON feeds built with
 * `Date#toISOString()` store every talk that way, while the admin always
 * writes a numeric offset. It is read in the viewer's zone, as are times
 * without any offset. `24:00` is midnight at the end of the day. Null when the
 * string is not an ISO date-time: the forms luxon read before, except week
 * and ordinal dates.
 */
export const parseEventDateTime = (iso: string): EventDateTime | null => {
    // Imported feeds are not typed: a number or null is no date either
    if (typeof iso !== 'string') return null
    const zone = ZONE_SUFFIX.exec(iso)?.[1]
    const dateTime = zone ? iso.slice(0, -zone.length - 2) : iso
    const [datePart, timePart, extra] = dateTime.split(/[Tt]/)
    if (extra !== undefined) return null
    const date = DATE.exec(datePart ?? '')
    const time = timePart === undefined ? null : TIME.exec(timePart)
    if (!date || (timePart !== undefined && !time)) return null
    // luxon read a zone suffix after a time only
    if (zone && timePart === undefined) return null

    const year = Number(date[1])
    const month = Number(date[2] ?? date[4] ?? 1)
    const day = Number(date[3] ?? date[5] ?? 1)
    const hour = Number(time?.[1] ?? 0)
    const minute = Number(time?.[2] ?? 0)
    const second = Number(time?.[3] ?? 0)
    const millisecond = Number((time?.[4] ?? '0').slice(0, 3).padEnd(3, '0'))
    const isEndOfDay =
        hour === 24 && minute === 0 && second === 0 && millisecond === 0
    if (
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > daysInMonth(year, month) ||
        (hour > 23 && !isEndOfDay) ||
        minute > 59 ||
        second > 59
    ) {
        return null
    }

    // The wall clock as UTC fields; hour 24 rolls over to the next day
    const utc = new Date(0)
    utc.setUTCFullYear(year, month - 1, day)
    utc.setUTCHours(hour, minute, second, millisecond)
    if (zone) {
        // The zone wins over the offset, as with luxon
        return fromZoneWallClock(utc.getTime(), zone)
    }

    const offset = time?.[5]
    if (!offset) {
        // On the viewer's clock; setFullYear keeps years before 100 as is
        const local = new Date(0)
        local.setFullYear(year, month - 1, day)
        local.setHours(hour, minute, second, millisecond)
        return { epochMilliseconds: local.getTime(), offsetMinutes: null }
    }
    if (offset.toUpperCase() === 'Z') {
        return { epochMilliseconds: utc.getTime(), offsetMinutes: null }
    }
    const offsetMinutes = parseOffset(offset)
    if (offsetMinutes === null) return null
    return {
        epochMilliseconds: utc.getTime() - offsetMinutes * MINUTE,
        offsetMinutes,
    }
}

/** The viewer's UTC offset in minutes at that instant. */
export const getViewerOffsetMinutes = (epochMilliseconds: number) =>
    -new Date(epochMilliseconds).getTimezoneOffset()

/** The offset the date-time is shown with: the event's, else the viewer's. */
const getShownOffsetMinutes = (dateTime: EventDateTime) =>
    dateTime.offsetMinutes ?? getViewerOffsetMinutes(dateTime.epochMilliseconds)

/**
 * A Date whose UTC fields are the event's wall clock: format it in UTC. A
 * fixed offset has no daylight saving time, so this works in every browser,
 * offset time zones in Intl or not.
 */
const toWallClock = (dateTime: EventDateTime) =>
    new Date(
        dateTime.epochMilliseconds + getShownOffsetMinutes(dateTime) * MINUTE
    )

/** The day in the event's time zone, yyyy-MM-dd (Latin digits). */
export const toEventISODate = (dateTime: EventDateTime) => {
    const wallClock = toWallClock(dateTime)
    const year = String(wallClock.getUTCFullYear()).padStart(4, '0')
    const month = String(wallClock.getUTCMonth() + 1).padStart(2, '0')
    const day = String(wallClock.getUTCDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

/** Formats the date-time on the event's clock, in the locale (default: the browser's). */
export const formatEventDateTime = (
    dateTime: EventDateTime,
    options: Intl.DateTimeFormatOptions,
    locale?: string
) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
        toWallClock(dateTime)
    )

/**
 * The ISO string of the date-time with its shown offset, as luxon wrote it
 * for the viewer's zone: `2026-06-28T09:00:00.000+02:00`, `+00:00` (not `Z`)
 * for a zero offset.
 */
export const toEventISO = (dateTime: EventDateTime) => {
    const offset = getShownOffsetMinutes(dateTime)
    const time = toWallClock(dateTime).toISOString().slice(10, -1)
    return `${toEventISODate(dateTime)}${time}${formatISOOffset(offset)}`
}

const formatISOOffset = (minutes: number) => {
    const sign = minutes < 0 ? '-' : '+'
    const hours = String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0')
    const rest = String(Math.abs(minutes) % 60).padStart(2, '0')
    return `${sign}${hours}:${rest}`
}

/**
 * The event's offset as luxon named it: the zone's short name in the locale
 * for a `[Area/City]` time (`EDT`, `GMT+2`), else `UTC+2`. Null on the
 * viewer's clock.
 */
export const formatEventOffsetName = (
    { epochMilliseconds, offsetMinutes, timeZone }: EventDateTime,
    locale?: string
) => {
    if (offsetMinutes === null) return null
    if (timeZone) {
        const name = new Intl.DateTimeFormat(locale, {
            timeZone,
            timeZoneName: 'short',
        })
            .formatToParts(epochMilliseconds)
            .find((part) => part.type === 'timeZoneName')?.value
        if (name) return name
    }
    return formatUTCOffset(offsetMinutes)
}

/** `UTC`, `UTC+2`, `UTC-7` or `UTC+5:45`. */
export const formatUTCOffset = (minutes: number) => {
    if (minutes === 0) return 'UTC'
    const sign = minutes < 0 ? '-' : '+'
    const hours = Math.floor(Math.abs(minutes) / 60)
    const rest = Math.abs(minutes) % 60
    return `UTC${sign}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`
}
