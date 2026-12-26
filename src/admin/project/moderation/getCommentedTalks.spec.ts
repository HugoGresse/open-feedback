import { expect, test } from 'vitest'
import type { Talk } from '../../../core/models'
import { getCommentedTalks, getTalkComments } from './getCommentedTalks'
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

test('reads a talk id that is the name of an object property', () => {
    const talk = { id: 'constructor', title: 'Constructors' } as Talk
    expect(getCommentedTalks([talk], {})).toEqual([])
    expect(getTalkComments({}, talk.id)).toEqual([])

    const comments = [{ voteId: 'v1' } as ModerationTextVote]
    expect(getCommentedTalks([talk], { constructor: comments })).toEqual([talk])
    expect(getTalkComments({ constructor: comments }, talk.id)).toBe(comments)
})
