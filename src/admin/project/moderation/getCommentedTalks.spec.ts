import { expect, test } from 'vitest'
import type { Talk } from '../../../core/models'
import { getCommentedTalks } from './getCommentedTalks'
import type { ModerationTextVote } from './moderationActionTypes'

test('keeps the talks with at least one comment, each once', () => {
    const talks = ['commented', 'deletedComments', 'noVote', 'commented'].map(
        (id) => ({ id, title: id }) as Talk
    )

    expect(
        getCommentedTalks(talks, {
            commented: [{ voteId: 'v1' } as ModerationTextVote],
            deletedComments: [],
            deletedTalk: [{ voteId: 'v2' } as ModerationTextVote],
        }).map((talk) => talk.id)
    ).toEqual(['commented'])
})
