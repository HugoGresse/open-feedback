import { DateTime } from 'luxon'
import type { TalksMap } from '../models'

/** A `schedule/{day}` document of a Hoverboard v2 project. */
export interface HoverboardScheduleDay {
    /** yyyy-MM-dd */
    date: string
    tracks: { title: string }[]
    timeslots: {
        startTime: string
        endTime: string
        /** One entry per track, `items` holds the session ids. */
        sessions: { items: string[] }[]
    }[]
}

export const formatTalksWithScheduledForHoverboardv2 = (
    talks: TalksMap,
    schedule: HoverboardScheduleDay[]
): TalksMap => {
    const formatedTalks: TalksMap = {}

    schedule.forEach((day) => {
        const tracks = day.tracks

        day.timeslots.forEach((timeslot) => {
            // toISO() is null for an invalid date: stored as undefined.
            const startTime =
                DateTime.fromISO(day.date + 'T' + timeslot.startTime).toISO() ??
                undefined
            const endTime =
                DateTime.fromISO(day.date + 'T' + timeslot.endTime).toISO() ??
                undefined
            timeslot.sessions.forEach((talk, index) => {
                talk.items.forEach((id) => {
                    if (!talks[id]) return
                    formatedTalks[id] = {
                        ...talks[id],
                        startTime,
                        endTime,
                        trackTitle: tracks[index].title,
                    }
                })
            })
        })
    })

    return formatedTalks
}

/**
 * Parses a talk date-time in the event's time zone: the offset stored in the
 * ISO string (e.g. `+02:00`), not the viewer's. The talk list and the talk
 * page both use it, so a talk is listed under the day its page shows.
 *
 * A UTC time (`Z`) says nothing about the event's zone: JSON feeds built with
 * `Date#toISOString()` store every talk that way, while the admin always
 * writes a numeric offset. It is read in the viewer's zone, as are times
 * without any offset.
 */
export const toEventDateTime = (iso: string) => {
    const dateTime = DateTime.fromISO(iso, { setZone: true })
    return UTC_DESIGNATOR.test(iso) ? dateTime.toLocal() : dateTime
}

const UTC_DESIGNATOR = /z$/i

/**
 * A picked talk date-time as stored: ISO with its numeric offset, `null` when
 * empty or invalid. luxon writes a `+00:00` time as `Z`, which
 * toEventDateTime would read in the viewer's zone: write `+00:00` instead.
 */
export const toStoredDateTime = (dateTime: DateTime | null | undefined) => {
    const iso = dateTime?.isValid ? dateTime.toISO() : null
    return iso && UTC_DESIGNATOR.test(iso) ? `${iso.slice(0, -1)}+00:00` : iso
}

/** The talk's day in the event's time zone, yyyy-MM-dd, or TALK_NO_DATE. */
export const getDateFromStartTime = (startTime: string | null | undefined) => {
    if (!startTime) {
        return TALK_NO_DATE
    }
    const dateTime = toEventDateTime(startTime)
    if (dateTime.isValid) {
        // Not toFormat: it writes the browser locale's digits (fa-IR: ۲۰۲۶)
        return dateTime.toISODate()
    }
    return TALK_NO_DATE
}

export const TALK_NO_DATE = '0'
