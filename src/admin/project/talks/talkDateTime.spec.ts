import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { DateTime, Settings } from 'luxon'
import { toEventDateTime, toStoredDateTime } from './talkDateTime'

// The editor's time zone is luxon's default zone
const VIEWER_ZONES = ['UTC', 'Pacific/Honolulu', 'Asia/Tokyo', 'Europe/Paris']

const originalZone = Settings.defaultZone

describe.each(VIEWER_ZONES)('editor in %s', (viewerZone) => {
    beforeEach(() => {
        Settings.defaultZone = viewerZone
    })
    afterEach(() => {
        Settings.defaultZone = originalZone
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
