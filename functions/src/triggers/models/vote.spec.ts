import { describe, expect, it } from 'vitest'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { type AggregatedVote, getAggregatedTextVotes } from './AggregatedVote'
import {
    getLatestTextVote,
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_STATUS_HIDDEN,
    VOTE_TYPE_TEXT_PLUS,
    Vote,
    type VoteData,
} from './vote'

const textVote = {
    text: 'nice talk',
    createdAt: {},
    updatedAt: {},
    userId: 'u1',
    plus: 2,
}

describe('getAggregatedTextVotes', () => {
    it('returns the text votes of a text vote item', () => {
        expect(
            getAggregatedTextVotes({ vi1: { t1: textVote } }, 'vi1')
        ).toEqual({ t1: textVote })
    })

    it('returns undefined for a boolean vote item count', () => {
        expect(getAggregatedTextVotes({ vi1: 3 }, 'vi1')).toBeUndefined()
    })

    it('returns undefined without an aggregate or vote item', () => {
        expect(getAggregatedTextVotes(undefined, 'vi1')).toBeUndefined()
        expect(getAggregatedTextVotes({}, 'vi1')).toBeUndefined()
        expect(
            getAggregatedTextVotes(
                { vi1: null } as unknown as AggregatedVote,
                'vi1'
            )
        ).toBeUndefined()
    })
})

describe('Vote.getVoteItemIncrementAggregation for an up-vote on a text', () => {
    const upVote = new Vote('v1', {
        projectId: 'p1',
        talkId: 's1',
        voteItemId: 'vi1',
        userId: 'u2',
        voteId: 't1',
        voteType: VOTE_TYPE_TEXT_PLUS,
        status: VOTE_STATUS_ACTIVE,
        createdAt: {},
        updatedAt: {},
    })

    it('increments the plus of an existing text vote', () => {
        expect(
            upVote.getVoteItemIncrementAggregation({ vi1: { t1: textVote } })
        ).toEqual({ vi1: { t1: { plus: FieldValue.increment(1) } } })
    })

    it.each<[string, AggregatedVote | undefined]>([
        ['no aggregate', undefined],
        ['no text vote', { vi1: {} }],
        ['a deleted text vote', { vi1: { t1: {} } }],
        ['a vote item holding a count', { vi1: 3 }],
    ])('ignores the up-vote with %s', (_, aggregatedVote) => {
        expect(upVote.getVoteItemIncrementAggregation(aggregatedVote)).toEqual(
            {}
        )
    })
})

describe('Vote.getVoteItemIncrementAggregation for a text vote', () => {
    const vote = new Vote('t1', {
        projectId: 'p1',
        talkId: 's1',
        voteItemId: 'vi1',
        userId: 'u1',
        text: 'edited',
        status: VOTE_STATUS_ACTIVE,
        createdAt: {},
        updatedAt: {},
    })
    const written = {
        text: 'edited',
        createdAt: {},
        updatedAt: {},
        userId: 'u1',
    }

    it('keeps the up-votes of an existing text vote', () => {
        expect(
            vote.getVoteItemIncrementAggregation({ vi1: { t1: textVote } })
        ).toEqual({ vi1: { t1: written } })
    })

    it('starts at one up-vote when the vote item holds a count', () => {
        expect(vote.getVoteItemIncrementAggregation({ vi1: 3 })).toEqual({
            vi1: { t1: { ...written, plus: 1 } },
        })
    })
})

const commentData = (fields: Partial<VoteData> = {}): VoteData => ({
    projectId: 'p1',
    talkId: 's1',
    voteItemId: 'vi1',
    userId: 'u1',
    text: 'first version',
    status: VOTE_STATUS_ACTIVE,
    createdAt: {},
    updatedAt: {},
    ...fields,
})

describe('isShownAgain', () => {
    const shownAt = (unhiddenAt?: Timestamp | null, change = {}) =>
        new Vote('t1', {
            ...commentData(change),
            ...(unhiddenAt !== undefined && { unhiddenAt }),
        })
    const at = (seconds: number) => new Timestamp(seconds, 0)

    it.each([
        ['shown', undefined, at(1), true],
        ['shown, not dated yet', undefined, null, true],
        ['then dated', null, at(1), true],
        ['shown another time', at(1), at(2), true],
        ['edited after it', at(1), at(1), false],
        ['edited before its date', null, null, false],
        ['never shown', undefined, undefined, false],
    ])('%s', (_, before, after, expected) => {
        expect(shownAt(after).isShownAgain(shownAt(before))).toBe(expected)
    })

    it('ignores an up-vote', () => {
        const vote = shownAt(at(1), { voteType: VOTE_TYPE_TEXT_PLUS })
        expect(vote.isShownAgain(shownAt())).toBe(false)
    })
})

describe('getLatestTextVote', () => {
    const comment = new Vote('t1', commentData())
    const upVote = new Vote(
        'v1',
        commentData({
            userId: 'u2',
            text: undefined,
            voteId: 't1',
            voteType: VOTE_TYPE_TEXT_PLUS,
        })
    )

    it('writes the current text of an edited comment', () => {
        const current = commentData({ text: 'edited' })
        expect(getLatestTextVote(comment, current)?.voteData).toEqual(current)
    })

    it.each<[string, Partial<VoteData>]>([
        ['deleted', { status: VOTE_STATUS_DELETED }],
        ['hidden', { status: VOTE_STATUS_HIDDEN }],
        [
            'hidden, then edited by its author',
            { hiddenAt: Timestamp.fromMillis(1) },
        ],
        ['emptied', { text: '' }],
        ['moved to another talk', { talkId: 's2' }],
    ])('removes a comment since then %s', (_, change) => {
        expect(
            getLatestTextVote(comment, commentData(change))?.isActive()
        ).toBe(false)
    })

    it('counts an up-vote only while its comment is there', () => {
        expect(getLatestTextVote(upVote, commentData())).toBe(upVote)
        expect(
            getLatestTextVote(
                upVote,
                commentData({ status: VOTE_STATUS_DELETED })
            )
        ).toBeUndefined()
    })

    it('changes nothing for a comment that is gone', () => {
        expect(getLatestTextVote(comment, undefined)).toBeUndefined()
        expect(getLatestTextVote(upVote, undefined)).toBeUndefined()
    })
})
