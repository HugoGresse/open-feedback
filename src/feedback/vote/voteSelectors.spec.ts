import { describe, expect, test } from 'vitest'
import type { RootState } from '../../store'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_STATUS_HIDDEN,
} from '../../core/contants'
import type { FirestoreDate, Vote } from '../../core/models'
import {
    getActiveUserVotesByTalkAndVoteItemSelector,
    getVotesByTalkSelector,
} from './voteSelectors'

// Dates are irrelevant to the selectors
const date = {} as FirestoreDate

const vote = (fields: Partial<Vote>): Vote => ({
    id: 'v1',
    projectId: 'p1',
    talkId: 't1',
    voteItemId: 'vi1',
    userId: 'u1',
    status: VOTE_STATUS_ACTIVE,
    createdAt: date,
    updatedAt: date,
    ...fields,
})

const stateOf = (...votes: Vote[]) =>
    ({
        votes: {
            currentUserVotes: Object.fromEntries(
                votes.map((vote) => [vote.id, vote])
            ),
        },
    }) as unknown as RootState

describe('getVotesByTalkSelector', () => {
    test('keeps an active vote', () => {
        const active = vote({ status: VOTE_STATUS_ACTIVE })
        expect(getVotesByTalkSelector(stateOf(active))).toEqual({ t1: active })
    })

    test('keeps a vote hidden by the moderation', () => {
        const hidden = vote({ status: VOTE_STATUS_HIDDEN })
        expect(getVotesByTalkSelector(stateOf(hidden))).toEqual({ t1: hidden })
    })

    test('leaves out the talk of a removed vote', () => {
        const removed = vote({ status: VOTE_STATUS_DELETED })
        expect(getVotesByTalkSelector(stateOf(removed))).toEqual({})
    })

    test('keeps the active vote of a talk with a removed one, in any order', () => {
        const active = vote({ id: 'v1', voteItemId: 'vi1' })
        const removed = vote({
            id: 'v2',
            voteItemId: 'vi2',
            status: VOTE_STATUS_DELETED,
        })
        expect(getVotesByTalkSelector(stateOf(active, removed))).toEqual({
            t1: active,
        })
        expect(getVotesByTalkSelector(stateOf(removed, active))).toEqual({
            t1: active,
        })
    })
})

describe('getActiveUserVotesByTalkAndVoteItemSelector', () => {
    test('groups the active and hidden votes of the talk by vote item', () => {
        const active = vote({ id: 'v1' })
        const hidden = vote({ id: 'v2', status: VOTE_STATUS_HIDDEN })
        const removed = vote({ id: 'v3', status: VOTE_STATUS_DELETED })
        const otherItem = vote({ id: 'v4', voteItemId: 'vi2' })
        const otherTalk = vote({ id: 'v5', talkId: 't2' })
        expect(
            getActiveUserVotesByTalkAndVoteItemSelector(
                stateOf(active, hidden, removed, otherItem, otherTalk),
                't1'
            )
        ).toEqual({ vi1: [active, hidden], vi2: [otherItem] })
    })
})
