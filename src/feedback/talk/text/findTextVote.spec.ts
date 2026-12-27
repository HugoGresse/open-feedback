import { describe, expect, test } from 'vitest'
import { findTextVote } from './findTextVote'
import { VOTE_STATUS_ACTIVE, VOTE_TYPE_TEXT_PLUS } from '../../../core/contants'
import type { FirestoreDate, Vote } from '../../../core/models'

const vote = (id: string, fields: Partial<Vote> = {}): Vote => ({
    id,
    projectId: 'p1',
    talkId: 't1',
    voteItemId: 'vi1',
    userId: 'u1',
    status: VOTE_STATUS_ACTIVE,
    // Dates are irrelevant here
    createdAt: {} as FirestoreDate,
    updatedAt: {} as FirestoreDate,
    ...fields,
})
const upVote = vote('up', { voteType: VOTE_TYPE_TEXT_PLUS, voteId: 'other' })
const first = vote('first', { text: 'first' })
const second = vote('second', { text: 'second' })

describe('findTextVote', () => {
    test('finds the comment, not an up-vote', () => {
        expect(findTextVote([upVote, first])).toBe(first)
        expect(findTextVote([upVote])).toBeUndefined()
        expect(findTextVote(undefined, 'first')).toBeUndefined()
    })

    test('prefers the comment shown in the field', () => {
        expect(findTextVote([first, second], 'second')).toBe(second)
    })

    test('finds the comment saved after the one shown failed to save', () => {
        expect(findTextVote([second], 'failed')).toBe(second)
    })
})
