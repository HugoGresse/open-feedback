import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { DateTime, Settings } from 'luxon'
import { formatTalkDateTime as format } from './formatTalkDateTime'
import { getDateFromStartTime } from '../../core/talks/talksUtils'

const originalZone = Settings.defaultZone
const originalLocale = Settings.defaultLocale

/**
 * Newer ICU (Node 24) puts a narrow no-break space before AM/PM: compare
 * with plain spaces so the expectations hold on every runtime.
 */
const formatTalkDateTime = (...args: Parameters<typeof format>) =>
    format(...args).replace(/\s/g, ' ')

const useViewer = (viewerZone: string) => {
    beforeEach(() => {
        Settings.defaultZone = viewerZone
        Settings.defaultLocale = 'en-US'
    })
    afterEach(() => {
        Settings.defaultZone = originalZone
        Settings.defaultLocale = originalLocale
    })
}

describe.each(['UTC', 'Pacific/Honolulu', 'Asia/Tokyo', 'America/New_York'])(
    'viewer in %s',
    (viewerZone) => {
        useViewer(viewerZone)

        test.each([
            [
                '2026-06-28T00:30:00+02:00',
                '2026-06-28T01:15:00+02:00',
                'Sunday, June 28 / 12:30 AM - 1:15 AM (UTC+2)',
            ],
            [
                '2026-06-28T23:30:00+02:00',
                '2026-06-29T00:15:00+02:00',
                'Sunday, June 28 / 11:30 PM - 12:15 AM (UTC+2)',
            ],
            [
                '2026-03-10T22:00:00-07:00',
                null,
                'Tuesday, March 10 / 10:00 PM (UTC-7)',
            ],
            // 2:30 AM does not exist in New York on March 8, 2026 (DST): the
            // event's time is shown as is, not moved to 3:30 AM.
            [
                '2026-03-08T02:30:00+01:00',
                '2026-03-08T03:15:00+01:00',
                'Sunday, March 8 / 2:30 AM - 3:15 AM (UTC+1)',
            ],
        ])('%s - %s shows "%s"', (startTime, endTime, expected) => {
            expect(formatTalkDateTime(startTime, endTime)).toBe(expected)
        })

        test('names the day the talk list files the talk under', () => {
            for (const startTime of [
                '2026-06-28T00:30:00+02:00',
                '2026-06-28T23:59:00+02:00',
                '2026-06-27T23:30:00.000Z',
                '2026-01-05T06:00:00+13:00',
            ]) {
                const listDay = DateTime.fromISO(
                    getDateFromStartTime(startTime)
                ).toLocaleString({
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                })
                expect(formatTalkDateTime(startTime, null)).toMatch(
                    new RegExp(`^${listDay} / `)
                )
            }
        })

        test('adds the year to full dates', () => {
            expect(
                formatTalkDateTime('2026-06-28T09:00:00+02:00', null, true)
            ).toBe('Sunday, June 28, 2026 / 9:00 AM (UTC+2)')
        })

        test('leaves out a missing or unreadable time', () => {
            expect(formatTalkDateTime(null, null)).toBe('')
            expect(formatTalkDateTime('TBD', '2026-06-28T10:00:00+02:00')).toBe(
                ''
            )
            expect(formatTalkDateTime('2026-06-28T09:00:00+02:00', 'TBD')).toBe(
                'Sunday, June 28 / 9:00 AM (UTC+2)'
            )
        })
    }
)

describe('event zone label', () => {
    describe('viewer in Europe/Paris', () => {
        useViewer('Europe/Paris')

        test('is left out when the viewer shares the event clock', () => {
            expect(
                formatTalkDateTime(
                    '2026-06-28T09:00:00+02:00',
                    '2026-06-28T09:50:00+02:00'
                )
            ).toBe('Sunday, June 28 / 9:00 AM - 9:50 AM')
        })

        test('is shown when the offsets differ at that date', () => {
            // Paris is on UTC+1 in January.
            expect(formatTalkDateTime('2026-01-15T09:00:00+02:00', null)).toBe(
                'Thursday, January 15 / 9:00 AM (UTC+2)'
            )
        })

        test('shows UTC for a zero offset', () => {
            expect(formatTalkDateTime('2026-06-28T09:00:00+00:00', null)).toBe(
                'Sunday, June 28 / 9:00 AM (UTC)'
            )
        })
    })

    describe.each(['Pacific/Honolulu', 'Asia/Tokyo'])(
        'viewer in %s',
        (viewerZone) => {
            useViewer(viewerZone)

            test('shows an offset with minutes in full', () => {
                expect(
                    formatTalkDateTime('2026-06-28T09:00:00+05:45', null)
                ).toBe('Sunday, June 28 / 9:00 AM (UTC+5:45)')
            })

            test('is never shown for a UTC (Z) time, read in the viewer zone', () => {
                expect(
                    formatTalkDateTime('2026-06-28T09:00:00Z', null)
                ).not.toContain('(')
            })
        }
    )
})
