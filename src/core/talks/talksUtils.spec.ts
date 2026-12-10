import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { DateTime, Settings } from 'luxon'
import {
    getDateFromStartTime,
    TALK_NO_DATE,
    toEventDateTime,
    toStoredDateTime,
} from './talksUtils'

// The viewer's time zone is luxon's default zone: each test runs under the
// zones below, so a result that depends on the viewer shows up as a failure.
const VIEWER_ZONES = [
    'UTC',
    'Pacific/Honolulu', // UTC-10
    'Asia/Tokyo', // UTC+9
    'Pacific/Kiritimati', // UTC+14
    'Europe/Paris', // the event's own zone in summer
]

const originalZone = Settings.defaultZone

describe.each(VIEWER_ZONES)('viewer in %s', (viewerZone) => {
    beforeEach(() => {
        Settings.defaultZone = viewerZone
    })
    afterEach(() => {
        Settings.defaultZone = originalZone
    })

    test('the viewer zone is applied', () => {
        expect(DateTime.local().zoneName).toBe(viewerZone)
    })

    describe('getDateFromStartTime', () => {
        test.each([
            // Event in +02:00, just after midnight: June 27 in Honolulu
            ['2026-06-28T00:30:00+02:00', '2026-06-28'],
            ['2026-06-28T00:00:00.000+02:00', '2026-06-28'],
            // Just before midnight: June 29 in Tokyo
            ['2026-06-28T23:59:00+02:00', '2026-06-28'],
            ['2026-06-28T23:30:00.000+02:00', '2026-06-28'],
            // Mid-day
            ['2026-06-28T14:00:00+02:00', '2026-06-28'],
            // Event west of UTC, late evening: next day in UTC and Tokyo
            ['2026-03-10T22:00:00-07:00', '2026-03-10'],
            // Event far east of UTC, early morning: previous day in UTC
            ['2026-01-05T06:00:00+13:00', '2026-01-05'],
            // A zero offset is a zone like any other
            ['2026-01-10T23:30:00.000+00:00', '2026-01-10'],
        ])('%s is listed on %s', (startTime, expected) => {
            expect(getDateFromStartTime(startTime)).toBe(expected)
        })

        test("a UTC time (Z) is listed on the viewer's day", () => {
            // No event zone in a `Z` time: same day as the viewer's clock
            const startTime = '2026-06-27T23:30:00.000Z'
            expect(getDateFromStartTime(startTime)).toBe(
                DateTime.fromISO(startTime).toISODate()
            )
        })

        test('a time without offset is listed on its written day', () => {
            expect(getDateFromStartTime('2026-06-28T00:30:00')).toBe(
                '2026-06-28'
            )
            expect(getDateFromStartTime('2026-06-28')).toBe('2026-06-28')
        })

        test('writes Latin digits whatever the locale', () => {
            const originalLocale = Settings.defaultLocale
            try {
                Settings.defaultLocale = 'fa-IR'
                expect(getDateFromStartTime('2026-06-28T00:30:00+02:00')).toBe(
                    '2026-06-28'
                )
            } finally {
                Settings.defaultLocale = originalLocale
            }
        })

        test('a missing or invalid start time has no date', () => {
            expect(getDateFromStartTime(undefined)).toBe(TALK_NO_DATE)
            expect(getDateFromStartTime(null)).toBe(TALK_NO_DATE)
            expect(getDateFromStartTime('')).toBe(TALK_NO_DATE)
            expect(getDateFromStartTime('not a date')).toBe(TALK_NO_DATE)
        })
    })

    describe('toEventDateTime', () => {
        test('keeps the offset stored in the ISO string', () => {
            const dateTime = toEventDateTime('2026-06-28T00:30:00+02:00')
            expect(dateTime.offset).toBe(120)
            expect(dateTime.day).toBe(28)
            expect(dateTime.hour).toBe(0)
            expect(dateTime.minute).toBe(30)
        })

        test("reads a UTC time (Z) in the viewer's zone", () => {
            const dateTime = toEventDateTime('2026-06-27T23:30:00.000Z')
            expect(dateTime.zoneName).toBe(viewerZone)
            expect(dateTime.toMillis()).toBe(
                Date.parse('2026-06-27T23:30:00.000Z')
            )
        })
    })

    describe('toStoredDateTime', () => {
        // The admin edits a talk through toEventDateTime and saves it back
        // through toStoredDateTime: the stored value must not change,
        // whatever the editor's zone.
        test.each([
            '2026-06-28T00:30:00.000+02:00',
            '2026-03-10T22:00:00.000-07:00',
            '2026-01-05T06:00:00.000+13:00',
            '2026-01-10T09:00:00.000+00:00',
            '2026-06-28T09:00:00.000+05:45',
        ])('keeps %s as it is', (stored) => {
            expect(toStoredDateTime(toEventDateTime(stored))).toBe(stored)
        })

        test('never writes Z', () => {
            expect(
                toStoredDateTime(
                    DateTime.fromISO('2026-06-28T09:00:00Z', { zone: 'utc' })
                )
            ).toBe('2026-06-28T09:00:00.000+00:00')
        })

        test('writes null for an empty or invalid date', () => {
            expect(toStoredDateTime(null)).toBeNull()
            expect(toStoredDateTime(undefined)).toBeNull()
            expect(toStoredDateTime(toEventDateTime(''))).toBeNull()
        })
    })
})
