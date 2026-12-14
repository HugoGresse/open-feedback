import { describe, expect, test } from 'vitest'
import { formatRelativeTime } from './relativeTime'
import { useViewerTimeZone } from './viewerTimeZone.testUtils'

const NOW = new Date('2026-06-28T12:00:00Z')
const ago = (milliseconds: number) => new Date(NOW.getTime() - milliseconds)
const format = (date: Date) => formatRelativeTime(date, NOW, 'en-US')

describe('formatRelativeTime', () => {
    test.each([
        [ago(1_000), '1 second ago'],
        [ago(59_000), '59 seconds ago'],
        [ago(90_000), '1 minute ago'],
        [ago(3 * 3_600_000 + 59 * 60_000), '3 hours ago'],
        [ago(25 * 3_600_000), '1 day ago'],
        [ago(40 * 86_400_000), '1 month ago'],
        [ago(400 * 86_400_000), '1 year ago'],
        [new Date(NOW.getTime() + 2 * 86_400_000), 'in 2 days'],
    ])('%s is "%s"', (date, expected) => {
        expect(format(date)).toBe(expected)
    })

    test('counts whole calendar months', () => {
        expect(format(new Date('2026-05-29T12:00:00Z'))).toBe('30 days ago')
        expect(format(new Date('2026-05-28T12:00:00Z'))).toBe('1 month ago')
    })

    describe('on the viewer calendar, as luxon counted', () => {
        useViewerTimeZone('Europe/Paris')
        const local = (iso: string) => new Date(iso)

        test.each([
            // Month ends clamp: Jan 31 + 1 month is Feb 28
            ['2026-01-31T12:00', '2026-02-28T12:00', '1 month ago'],
            ['2026-03-31T08:00', '2026-04-30T09:00', '1 month ago'],
            ['2025-11-30T12:00', '2026-02-28T12:00', '3 months ago'],
            ['2024-02-29T12:00', '2026-02-28T12:00', '2 years ago'],
            // Calendar days across daylight saving changes
            ['2026-03-28T12:00', '2026-03-30T12:00', '2 days ago'],
            ['2026-10-24T12:30', '2026-10-25T12:00', '24 hours ago'],
        ])('%s at %s is "%s"', (date, now, expected) => {
            expect(formatRelativeTime(local(date), local(now), 'en-US')).toBe(
                expected
            )
        })
    })
})
