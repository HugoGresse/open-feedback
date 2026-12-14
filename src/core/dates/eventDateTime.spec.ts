import { describe, expect, test } from 'vitest'
import {
    formatEventDateTime,
    formatUTCOffset,
    parseEventDateTime,
    toEventISO,
    toEventISODate,
} from './eventDateTime'
import { useViewerTimeZone } from './viewerTimeZone.testUtils'

describe.each(['UTC', 'Pacific/Honolulu', 'Asia/Tokyo', 'Europe/Paris'])(
    'viewer in %s',
    (viewerZone) => {
        useViewerTimeZone(viewerZone)

        describe('parseEventDateTime', () => {
            test('keeps the offset stored in the ISO string', () => {
                expect(parseEventDateTime('2026-06-28T00:30:00+02:00')).toEqual(
                    {
                        epochMilliseconds: Date.parse('2026-06-27T22:30:00Z'),
                        offsetMinutes: 120,
                    }
                )
            })

            test('reads every offset notation', () => {
                for (const offset of ['+05:45', '+0545']) {
                    expect(
                        parseEventDateTime(`2026-06-28T09:00${offset}`)
                            ?.offsetMinutes
                    ).toBe(345)
                }
                expect(
                    parseEventDateTime('2026-06-28T09:00-07')?.offsetMinutes
                ).toBe(-420)
                expect(
                    parseEventDateTime('2026-06-28T09:00:00.000+00:00')
                        ?.offsetMinutes
                ).toBe(0)
            })

            test("reads a UTC time (Z) on the viewer's clock", () => {
                expect(parseEventDateTime('2026-06-27T23:30:00.000Z')).toEqual({
                    epochMilliseconds: Date.parse('2026-06-27T23:30:00.000Z'),
                    offsetMinutes: null,
                })
            })

            test("reads a time without offset on the viewer's clock", () => {
                expect(parseEventDateTime('2026-06-28T09:15')).toEqual({
                    epochMilliseconds: new Date(2026, 5, 28, 9, 15).getTime(),
                    offsetMinutes: null,
                })
                expect(parseEventDateTime('2026-06-28')).toEqual({
                    epochMilliseconds: new Date(2026, 5, 28).getTime(),
                    offsetMinutes: null,
                })
            })

            test('reads the basic format and fractions', () => {
                expect(
                    parseEventDateTime('20260628T091500,5+0200')
                        ?.epochMilliseconds
                ).toBe(Date.parse('2026-06-28T07:15:00.500Z'))
            })

            test.each([
                '',
                'TBD',
                '2026-06-28 09:00',
                '2026-13-01',
                '2026-02-29',
                '2026-06-31T09:00',
                '2026-06-28T24:01',
                ' 2026-06-28T09:00+02:00',
                '2026-06-28T09:00+02:00[u-ca=gregory]',
                '2026-06-28T09:00+02:00[Mars/Olympus]',
                '2026-06-28[Europe/Paris]',
                '2026-06-28T09:00[+02:00]',
                '2026-06-28T09:00[EST5EDT]',
                '2026-06-28T09:60',
                '2026-06-28T09:00+25:00',
                '2026-06-28T09:00:00+02:00x',
                'June 28, 2026',
            ])('%s is no date-time', (iso) => {
                expect(parseEventDateTime(iso)).toBeNull()
            })

            test('a value that is not a string is no date-time', () => {
                expect(
                    parseEventDateTime(1782633600 as unknown as string)
                ).toBeNull()
                expect(parseEventDateTime(null as unknown as string)).toBeNull()
            })

            test('reads 24:00 as midnight at the end of the day', () => {
                expect(parseEventDateTime('2026-06-28T24:00:00+02:00')).toEqual(
                    parseEventDateTime('2026-06-29T00:00:00+02:00')
                )
            })

            test('reads a zone suffix in that zone, as luxon did', () => {
                // Temporal and Java's ZonedDateTime write the zone after the offset
                expect(
                    parseEventDateTime(
                        '2026-06-28T09:00:00-04:00[America/Toronto]'
                    )
                ).toEqual({
                    epochMilliseconds: Date.parse('2026-06-28T13:00:00Z'),
                    offsetMinutes: -240,
                    timeZone: 'America/Toronto',
                })
                // Without an offset, and in winter time
                expect(
                    parseEventDateTime('2026-01-15T09:00[Europe/Paris]')
                ).toEqual({
                    epochMilliseconds: Date.parse('2026-01-15T08:00:00Z'),
                    offsetMinutes: 60,
                    timeZone: 'Europe/Paris',
                })
                // The zone wins over a contradicting offset
                expect(
                    parseEventDateTime('2026-06-28T09:00+05:00[Europe/Paris]')
                ).toEqual({
                    epochMilliseconds: Date.parse('2026-06-28T07:00:00Z'),
                    offsetMinutes: 120,
                    timeZone: 'Europe/Paris',
                })
            })

            test('moves a zone time skipped by daylight saving forward, as luxon did', () => {
                // 02:30 does not exist in Paris on March 31, 2024: 03:30 (+02:00)
                expect(
                    parseEventDateTime('2024-03-31T02:30:00[Europe/Paris]')
                ).toEqual({
                    epochMilliseconds: Date.parse('2024-03-31T01:30:00Z'),
                    offsetMinutes: 120,
                    timeZone: 'Europe/Paris',
                })
                expect(
                    parseEventDateTime('2024-03-10T02:30:00[America/New_York]')
                ).toEqual({
                    epochMilliseconds: Date.parse('2024-03-10T07:30:00Z'),
                    offsetMinutes: -240,
                    timeZone: 'America/New_York',
                })
            })

            test('reads year 0 with a zone suffix', () => {
                const dateTime = parseEventDateTime('0000-06-01T10:00:00[UTC]')
                expect(dateTime && toEventISO(dateTime)).toBe(
                    '0000-06-01T10:00:00.000+00:00'
                )
            })

            test('reads a fraction of any length', () => {
                expect(
                    parseEventDateTime('2026-06-28T09:00:00.1234567891+02:00')
                        ?.epochMilliseconds
                ).toBe(Date.parse('2026-06-28T07:00:00.123Z'))
            })

            test('reads February 29 of a leap year', () => {
                expect(
                    parseEventDateTime('2028-02-29T09:00+01:00')
                ).not.toBeNull()
            })
        })

        describe('toEventISODate', () => {
            test.each([
                ['2026-06-28T00:30:00+02:00', '2026-06-28'],
                ['2026-06-28T23:59:00+02:00', '2026-06-28'],
                ['2026-03-10T22:00:00-07:00', '2026-03-10'],
                ['2026-01-05T06:00:00+13:00', '2026-01-05'],
            ])('%s is on %s in the event zone', (iso, expected) => {
                const dateTime = parseEventDateTime(iso)
                expect(dateTime && toEventISODate(dateTime)).toBe(expected)
            })
        })

        describe('formatEventDateTime', () => {
            test('formats on the event clock', () => {
                const dateTime = parseEventDateTime('2026-06-28T23:30:00+02:00')
                expect(
                    dateTime &&
                        formatEventDateTime(
                            dateTime,
                            {
                                weekday: 'long',
                                hour: 'numeric',
                                minute: '2-digit',
                            },
                            'en-US'
                        ).replace(/\s/g, ' ')
                ).toBe('Sunday 11:30 PM')
            })
        })

        describe('toEventISO', () => {
            test('writes the event offset', () => {
                const dateTime = parseEventDateTime('2026-06-28T09:00+05:45')
                expect(dateTime && toEventISO(dateTime)).toBe(
                    '2026-06-28T09:00:00.000+05:45'
                )
            })

            test("writes a time without offset with the viewer's", () => {
                const dateTime = parseEventDateTime('2026-06-28T09:00')
                const iso = dateTime && toEventISO(dateTime)
                // A numeric offset, +00:00 for UTC: never Z
                expect(iso).toMatch(/^2026-06-28T09:00:00\.000[+-]\d\d:\d\d$/)
                // Read back, it is the same instant
                expect(Date.parse(iso ?? '')).toBe(dateTime?.epochMilliseconds)
            })
        })
    }
)

describe('formatUTCOffset', () => {
    test.each([
        [0, 'UTC'],
        [120, 'UTC+2'],
        [-420, 'UTC-7'],
        [345, 'UTC+5:45'],
        [-570, 'UTC-9:30'],
    ])('%i minutes is %s', (minutes, expected) => {
        expect(formatUTCOffset(minutes)).toBe(expected)
    })
})
