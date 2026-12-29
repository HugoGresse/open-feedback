import { describe, expect, test } from 'vitest'
import { showTextVote, type TextVoteFormState } from './textVoteForm'
import type { TextVote } from './findTextVote'
import { VOTE_STATUS_ACTIVE } from '../../../core/contants'
import type { FirestoreDate } from '../../../core/models'

const textVote: TextVote = {
    id: 'c1',
    projectId: 'p1',
    talkId: 't1',
    voteItemId: 'vi1',
    userId: 'u1',
    status: VOTE_STATUS_ACTIVE,
    text: 'saved',
    // Dates are irrelevant here
    createdAt: {} as FirestoreDate,
    updatedAt: {} as FirestoreDate,
}

const shown: TextVoteFormState = {
    dataLoaded: true,
    comment: 'saved',
    status: VOTE_STATUS_ACTIVE,
    vote: textVote,
}

/** The field once the user deleted the comment it showed. */
const deleted: TextVoteFormState = {
    ...shown,
    comment: '',
    status: null,
    vote: null,
}

describe('showTextVote', () => {
    test('fills the field when the votes load', () => {
        const form = { dataLoaded: false, comment: '', status: null }
        expect(showTextVote(form, textVote)).toEqual(shown)
    })

    test('fills the field again when the deletion is refused', () => {
        expect(showTextVote(deleted, textVote)).toEqual(shown)
    })

    test('does not take spaces for a text', () => {
        expect(showTextVote({ ...deleted, comment: ' \n' }, textVote)).toEqual(
            shown
        )
    })

    test('keeps the text typed since the refused deletion', () => {
        // Saving it edits the comment
        expect(
            showTextVote({ ...deleted, comment: 'typed' }, textVote)
        ).toEqual({ ...shown, comment: 'typed' })
    })
})
