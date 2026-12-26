import { describe, expect, it } from 'vitest'
import {
    createVoteTally,
    isVoteSummaryFresh,
    parseVoteSummary,
} from './voteSummary'

const SECOND = 1000
const MINUTE = 60 * SECOND
const QUARTER_HOUR = 15 * MINUTE

const summaryOf = (voterCount: number) => ({
    voterCount,
    voteCountByItem: {},
    votesByQuarterHour: [],
})

describe('isVoteSummaryFresh', () => {
    it.each([
        [2, 14 * MINUTE, true],
        [2, 15 * MINUTE, false],
        // Dated in the future by another clock
        [2, -20 * MINUTE, false],
        // The first test vote of a new event
        [0, 5 * SECOND, true],
        [0, 11 * SECOND, false],
    ])('with %d voters and an age of %d ms is %s', (voters, age, expected) => {
        expect(
            isVoteSummaryFresh(
                { summary: summaryOf(voters), computedAt: 1e12 },
                1e12 + age
            )
        ).toBe(expected)
    })
})

describe('parseVoteSummary', () => {
    it('reads what was stored', () => {
        expect(parseVoteSummary(JSON.stringify(summaryOf(3)))).toEqual(
            summaryOf(3)
        )
    })

    it.each([undefined, '', 'null', '{}', '{"voterCount":1'])(
        'returns null for %j',
        (json) => {
            expect(parseVoteSummary(json)).toBeNull()
        }
    )
})

describe('createVoteTally', () => {
    it('ignores the vote items that are not in the form', () => {
        const tally = createVoteTally(['fun'])
        const vote = { status: 'active', userId: 'u1', createdAtMs: null }
        tally.add({ ...vote, voteItemId: 'fun' })
        tally.add({ ...vote, voteItemId: 'forged' })

        expect(tally.toSummary().voteCountByItem).toEqual({ fun: 1 })
    })

    it('fits in a document with forged dates, and keeps the real hours', () => {
        const tally = createVoteTally([])
        const add = (createdAtMs: number) =>
            tally.add({
                status: 'active',
                userId: 'u1',
                voteItemId: 'fun',
                createdAtMs,
            })
        for (let index = 0; index < 60_000; index += 1) {
            add(index * QUARTER_HOUR)
        }
        const realHour = 1_780_000_200_000
        add(realHour)
        add(realHour + MINUTE)

        const summary = tally.toSummary()

        expect(JSON.stringify(summary).length).toBeLessThan(1024 * 1024)
        expect(summary.votesByQuarterHour.at(-1)?.[1]).toBe(2)
    })
})
