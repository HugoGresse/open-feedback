import { expect, it } from 'vitest'
import {
    GET_TEXT_VOTES_ERROR,
    GET_TEXT_VOTES_SUCCESS,
    HIDE_VOTE_SUCCESS,
    type ModerationTextVote,
    UNHIDE_VOTE_SUCCESS,
    VOTE_DELETED_BY_AUTHOR,
    VOTE_EDITED_BY_AUTHOR,
} from './moderationActionTypes'
import { adminModerationReducer } from './moderationReducer'

it('drops the comments missing from a new load, and the previous error', () => {
    const loaded = adminModerationReducer(undefined, {
        type: GET_TEXT_VOTES_SUCCESS,
        payload: { t1: [{ voteId: 'v1' } as ModerationTextVote] },
    })
    const failed = adminModerationReducer(loaded, {
        type: GET_TEXT_VOTES_ERROR,
        payload: 'offline',
    })
    expect(failed).toMatchObject({ ...loaded, textVotesError: 'offline' })

    expect(
        adminModerationReducer(failed, {
            type: GET_TEXT_VOTES_SUCCESS,
            payload: {},
        })
    ).toEqual({
        data: { textVotes: {} },
        textVotesLoaded: true,
        textVotesError: null,
    })
})

it.each(['t1', 'constructor'])(
    'hides a comment that a later load no longer lists (talk %s)',
    (talkId) => {
        const vote = { voteId: 'v1', talkId } as ModerationTextVote
        expect(() =>
            adminModerationReducer(undefined, {
                type: HIDE_VOTE_SUCCESS,
                payload: vote,
            })
        ).not.toThrow()
    }
)

it('takes only the comment its author deleted off the list', () => {
    const [deleted, kept, other] = [
        { voteId: 'v1', talkId: 't1' },
        { voteId: 'v2', talkId: 't1' },
        { voteId: 'v1', talkId: 't2' },
    ] as ModerationTextVote[]
    const loaded = adminModerationReducer(undefined, {
        type: GET_TEXT_VOTES_SUCCESS,
        payload: { t1: [deleted, kept], t2: [other] },
    })

    expect(
        adminModerationReducer(loaded, {
            type: VOTE_DELETED_BY_AUTHOR,
            payload: deleted,
        }).data.textVotes
    ).toEqual({ t1: [kept], t2: [other] })
})

it.each([
    [HIDE_VOTE_SUCCESS, 'active', 'hidden'],
    [UNHIDE_VOTE_SUCCESS, 'hidden', 'active'],
    [VOTE_EDITED_BY_AUTHOR, 'hidden', 'hidden'],
] as const)(
    '%s lists the current text of the comment, %s then %s',
    (type, before, after) => {
        const comment = {
            voteId: 'v1',
            talkId: 't1',
            text: 'Before',
            plus: 2,
            status: before,
        } as ModerationTextVote
        const other = { ...comment, voteId: 'v2' }
        const loaded = adminModerationReducer(undefined, {
            type: GET_TEXT_VOTES_SUCCESS,
            payload: { t1: [comment, other] },
        })
        const payload = { ...comment, text: 'After', updatedAt: null }

        expect(
            adminModerationReducer(loaded, { type, payload }).data.textVotes.t1
        ).toEqual([{ ...payload, status: after }, other])
    }
)
