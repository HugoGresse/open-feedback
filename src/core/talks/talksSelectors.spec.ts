import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { Settings } from 'luxon'
import {
    getCurrentTalksGroupByTrackSelector,
    getExtendedSearchTalksSelector,
    getTalksDatesSelector,
} from './talksSelectors'
import type { Talk } from '../models'

const talk = (id: string, startTime: string, trackTitle = 'Main'): Talk => ({
    id,
    title: id,
    trackTitle,
    startTime,
})

// An event in +02:00 running from June 27 to June 28, with talks next to
// midnight in the event's time zone.
const TALKS: Talk[] = [
    talk('day1-morning', '2026-06-27T09:00:00+02:00'),
    talk('day1-late', '2026-06-27T23:30:00+02:00'),
    talk('day2-midnight', '2026-06-28T00:00:00+02:00'),
    talk('day2-early', '2026-06-28T00:30:00+02:00'),
    talk('day2-late', '2026-06-28T23:59:00+02:00'),
]

const originalZone = Settings.defaultZone

describe.each(['Pacific/Honolulu', 'Asia/Tokyo', 'UTC'])(
    'viewer in %s',
    (viewerZone) => {
        beforeEach(() => {
            Settings.defaultZone = viewerZone
        })
        afterEach(() => {
            Settings.defaultZone = originalZone
        })

        test('lists the event days', () => {
            expect(getTalksDatesSelector.resultFunc(TALKS)).toEqual([
                '2026-06-27',
                '2026-06-28',
            ])
        })

        test.each([
            ['2026-06-27', ['day1-morning', 'day1-late']],
            ['2026-06-28', ['day2-midnight', 'day2-early', 'day2-late']],
        ])('groups the talks of %s', (date, expectedIds) => {
            const groups = getCurrentTalksGroupByTrackSelector.resultFunc(
                TALKS,
                date
            )
            expect(groups).toHaveLength(1)
            expect(groups[0].talks.map((t) => t.id)).toEqual(expectedIds)
        })

        test('extended search lists the talks of the other days', () => {
            expect(
                getExtendedSearchTalksSelector
                    .resultFunc(TALKS, '2026-06-27')
                    .map((t) => t.id)
            ).toEqual(['day2-midnight', 'day2-early', 'day2-late'])
        })
    }
)
