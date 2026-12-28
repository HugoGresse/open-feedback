import { DateTime, Settings } from 'luxon'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    createVoteTally,
    type DatedVoteSummary,
    type VoteToSummarize,
} from '../../../../functions/src/helpers/voteSummary.ts'
import type { VoteItem } from '../../../core/models'
import {
    getScaleResultsSelector,
    getTotalCommentsSelector,
    getTotalVoteCountSelector,
    getTotalVoterCountSelector,
    getVotesByDaySelector,
    getVotesByHourSelector,
} from './dashboardSelectors'

// The selectors import the store, which initializes Firebase.
vi.mock('../../../firebase.ts', () => ({}))

const booleanItems = [
    { id: 'fun', type: 'boolean' },
    { id: 'clear', type: 'boolean' },
] as VoteItem[]
const scaleItems = [{ id: 'pace', type: 'scale' }] as VoteItem[]
const textItems = [{ id: 'comment', type: 'text' }] as VoteItem[]
const voteItemIds = [...booleanItems, ...scaleItems, ...textItems].map(
    ({ id }) => id
)

const summarize = (votes: VoteToSummarize[]): DatedVoteSummary => {
    const tally = createVoteTally(voteItemIds)
    votes.forEach(tally.add)
    return { summary: tally.toSummary(), computedAt: 0 }
}

const pick = <T>(values: T[], index: number): T => values[index % values.length]

/** Deterministic votes, spread over the given days in creation order. */
const createVotes = (start: string, days: number): VoteToSummarize[] => {
    const startMs = Date.parse(start)
    const count = 600
    const step = (days * 24 * 60 * 60 * 1000) / count
    return Array.from({ length: count }, (_, index) => ({
        status: pick(
            ['active', 'active', 'deleted', 'active', 'hidden'],
            index
        ),
        userId: `user${(index * 7) % 83}`,
        voteItemId: pick(
            ['fun', 'comment', 'clear', 'pace', 'removedItem'],
            index
        ),
        createdAtMs: index % 97 === 0 ? null : startMs + index * step,
    }))
}

/** What the dashboard computed when it loaded every vote. */
const computeFromEveryVote = (votes: VoteToSummarize[]) => {
    const active = votes.filter(({ status }) => status === 'active')
    const countOf = (items: VoteItem[]) =>
        active.filter((vote) =>
            items.map(({ id }) => id).includes(vote.voteItemId)
        ).length
    const byDay: Record<string, number[]> = {}
    active.forEach(({ createdAtMs }) => {
        if (createdAtMs === null) return
        const date = DateTime.fromJSDate(new Date(createdAtMs))
        const day = date.toFormat('yyyy-MM-dd')
        byDay[day] ??= Array(24).fill(0)
        byDay[day][date.hour] += 1
    })
    return {
        voters: new Set(active.map(({ userId }) => userId)).size,
        votes: countOf([...booleanItems, ...scaleItems]),
        comments: countOf(textItems),
        byDay: Object.entries(byDay),
    }
}

const computeFromSummary = (voteSummary: DatedVoteSummary | null) => ({
    voters: getTotalVoterCountSelector.resultFunc(voteSummary),
    votes: getTotalVoteCountSelector.resultFunc(
        voteSummary,
        booleanItems,
        scaleItems
    ),
    comments: getTotalCommentsSelector.resultFunc(voteSummary, textItems),
    byDay: Object.entries(
        getVotesByDaySelector.resultFunc(
            getVotesByHourSelector.resultFunc(voteSummary)
        )
    ).map(([day, points]) => [day, points.map(({ y }) => y)]),
})

describe('figures from the vote summary', () => {
    const defaultZone = Settings.defaultZone
    afterEach(() => {
        Settings.defaultZone = defaultZone
    })

    it.each([
        ['UTC', '2026-06-10T07:00:00Z', 3],
        ['Europe/Paris', '2026-10-24T07:03:12Z', 3],
        ['America/New_York', '2026-03-07T07:03:12Z', 3],
        ['America/St_Johns', '2026-06-10T07:03:12Z', 3],
        ['Asia/Kolkata', '2026-06-10T07:03:12Z', 3],
        ['Asia/Kathmandu', '2025-12-30T07:03:12Z', 3],
        ['Australia/Lord_Howe', '2026-04-04T07:03:12Z', 3],
        ['Europe/Paris', '2026-06-10T07:03:12Z', 0.2],
    ])(
        'are the same as from every vote in %s from %s for %d days',
        (zone, start, days) => {
            Settings.defaultZone = zone
            const votes = createVotes(start, days)

            expect(computeFromSummary(summarize(votes))).toEqual(
                computeFromEveryVote(votes)
            )
        }
    )

    it.each([
        ['no summary', null],
        ['no votes', summarize([])],
    ])('are empty with %s', (_, voteSummary) => {
        expect(computeFromSummary(voteSummary)).toEqual({
            voters: 0,
            votes: 0,
            comments: 0,
            byDay: [],
        })
    })

    it('point to the start of each hour', () => {
        Settings.defaultZone = 'Asia/Kolkata'
        const [points] = Object.values(
            getVotesByDaySelector.resultFunc(
                getVotesByHourSelector.resultFunc(
                    summarize([
                        {
                            status: 'active',
                            userId: 'u1',
                            voteItemId: 'fun',
                            createdAtMs: Date.parse('2026-06-10T05:10:00Z'),
                        },
                    ])
                )
            )
        )

        expect(points).toHaveLength(24)
        expect(points[10]).toMatchObject({ x: '10', y: 1 })
        expect(points[10].dateTime.toFormat('yyyy-MM-dd HH:mm')).toBe(
            '2026-06-10 10:00'
        )
    })
})

describe('getScaleResultsSelector', () => {
    const talks = ['a', 'b', 'c', 'd'].map((talkId) => ({
        talkId,
        title: talkId,
        voteCount: 0,
        commentCount: 0,
        speakers: [],
        date: '2026-06-10',
    }))
    const toTalkVotes = (votes: Record<string, Record<string, number>>) =>
        Object.fromEntries(
            Object.entries(votes).map(([id, pace]) => [
                id,
                { id, votes: { pace } },
            ])
        )
    const labels = ['Slow', 'Right', 'Fast']
    // a and b have the same average, d has no vote on a step
    const talkVotes = toTalkVotes({
        a: { '1': 2, '3': 2 },
        b: { '2': 3 },
        c: { '2': 1, '3': 1 },
        d: { na: 4 },
    })

    it.each<['high' | 'middle', string[]]>([
        ['high', ['c', 'a', 'b']],
        ['middle', ['b', 'c', 'a']],
    ])('sorts the talks with votes, best answer: %s', (best, expected) => {
        const [results] = getScaleResultsSelector.resultFunc(
            [
                {
                    id: 'pace',
                    name: 'Pace',
                    type: 'scale',
                    scale: { best, labels },
                },
            ],
            talks,
            talkVotes
        )
        expect(results.talks.map(({ talkId }) => talkId)).toEqual(expected)
    })
})
