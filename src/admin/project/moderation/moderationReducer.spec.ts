import { expect, it } from 'vitest'
import {
    GET_TEXT_VOTES_ERROR,
    GET_TEXT_VOTES_SUCCESS,
    type ModerationTextVote,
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
