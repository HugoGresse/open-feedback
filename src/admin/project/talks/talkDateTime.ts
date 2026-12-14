import { DateTime } from 'luxon'

/**
 * Parses a talk date-time for the admin's luxon date pickers, in the event's
 * time zone: the offset stored in the ISO string (e.g. `+02:00`), not the
 * editor's. A UTC time (`Z`) is read in the editor's zone, as the feedback app
 * does (see parseEventDateTime).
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
