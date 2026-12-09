import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { DateTime, Settings } from 'luxon'
import {
    getDateFromStartTime,
    TALK_NO_DATE,
    toEventDateTime,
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
            // Stored in UTC: the day is the UTC day
            ['2026-06-27T23:30:00.000Z', '2026-06-27'],
        ])('%s is listed on %s', (startTime, expected) => {
            expect(getDateFromStartTime(startTime)).toBe(expected)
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

        test('the talk page shows the day the talk is listed on', () => {
            // The talk page formats toEventDateTime(startTime): the label
            // and the list group must name the same day.
            const startTime = '2026-06-28T00:30:00+02:00'
            const pageLabel = toEventDateTime(startTime)
                .setLocale('en-US')
                .toLocaleString({ month: 'long', day: 'numeric' })
            const listDay = DateTime.fromISO(getDateFromStartTime(startTime))
                .setLocale('en-US')
                .toLocaleString({ month: 'long', day: 'numeric' })
            expect(pageLabel).toBe('June 28')
            expect(listDay).toBe('June 28')
        })
    })
})
