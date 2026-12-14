import {
    parseEventDateTime,
    toEventISO,
    toEventISODate,
} from '../dates/eventDateTime'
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

const toISO = (iso: string) => {
    const dateTime = parseEventDateTime(iso)
    return dateTime ? toEventISO(dateTime) : undefined
}

export const formatTalksWithScheduledForHoverboardv2 = (
    talks: TalksMap,
    schedule: HoverboardScheduleDay[]
): TalksMap => {
    const formatedTalks: TalksMap = {}

    schedule.forEach((day) => {
        const tracks = day.tracks

        day.timeslots.forEach((timeslot) => {
            // On the viewer's clock with its offset; undefined when invalid
            const startTime = toISO(day.date + 'T' + timeslot.startTime)
            const endTime = toISO(day.date + 'T' + timeslot.endTime)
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

/** The talk's day in the event's time zone, yyyy-MM-dd, or TALK_NO_DATE. */
export const getDateFromStartTime = (startTime: string | null | undefined) => {
    if (!startTime) {
        return TALK_NO_DATE
    }
    const dateTime = parseEventDateTime(startTime)
    return dateTime ? toEventISODate(dateTime) : TALK_NO_DATE
}

export const TALK_NO_DATE = '0'
