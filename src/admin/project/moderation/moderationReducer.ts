import {
    GET_TEXT_VOTES_ERROR,
    GET_TEXT_VOTES_SUCCESS,
    HIDE_VOTE_SUCCESS,
    type ModerationAction,
    type ModerationTextVote,
    type ModerationTextVotes,
    UNHIDE_VOTE_SUCCESS,
    VOTE_DELETED_BY_AUTHOR,
    VOTE_EDITED_BY_AUTHOR,
} from './moderationActionTypes'
import { LOGOUT, type LogoutAction } from '../../auth/authActionTypes'
import {
    SELECT_PROJECT,
    type SelectProjectAction,
} from '../core/projectActionTypes'
import { VOTE_STATUS_ACTIVE, VOTE_STATUS_HIDDEN } from '../../../core/contants'
import type { VoteStatus } from '../../../core/models'
import { getTalkComments } from './getCommentedTalks'

export interface AdminModerationState {
    data: {
        textVotes: ModerationTextVotes
    }
    textVotesLoaded: boolean
    textVotesError: string | null
}

const initState: AdminModerationState = {
    data: {
        // { sessionId: [{...vote1}, {...vote2}], sessionId2: ... }
        textVotes: {},
    },
    textVotesLoaded: false,
    textVotesError: null,
}

/** Changes the comments of a talk, which a later load may no longer list. */
const changeTalkComments = (
    state: AdminModerationState,
    talkId: string,
    change: (comments: ModerationTextVote[]) => ModerationTextVote[]
): AdminModerationState => ({
    ...state,
    data: {
        ...state.data,
        textVotes: {
            ...state.data.textVotes,
            [talkId]: change(getTalkComments(state.data.textVotes, talkId)),
        },
    },
})

/** Lists a comment as its author last wrote it, with its status if it changed. */
const updateComment = (
    state: AdminModerationState,
    { talkId, voteId, text, updatedAt }: ModerationTextVote,
    status?: VoteStatus
): AdminModerationState =>
    changeTalkComments(state, talkId, (comments) =>
        comments.map((comment) =>
            comment.voteId === voteId
                ? {
                      ...comment,
                      text,
                      updatedAt,
                      status: status ?? comment.status,
                  }
                : comment
        )
    )

export const adminModerationReducer = (
    state: AdminModerationState = initState,
    action: ModerationAction | LogoutAction | SelectProjectAction
): AdminModerationState => {
    switch (action.type) {
        case GET_TEXT_VOTES_SUCCESS:
            return {
                ...state,
                data: {
                    ...state.data,
                    textVotes: action.payload,
                },
                textVotesLoaded: true,
                textVotesError: null,
            }
        case GET_TEXT_VOTES_ERROR:
            return {
                ...state,
                textVotesError: action.payload,
            }
        case HIDE_VOTE_SUCCESS:
            return updateComment(state, action.payload, VOTE_STATUS_HIDDEN)
        case UNHIDE_VOTE_SUCCESS:
            return updateComment(state, action.payload, VOTE_STATUS_ACTIVE)
        case VOTE_EDITED_BY_AUTHOR:
            return updateComment(state, action.payload)
        case VOTE_DELETED_BY_AUTHOR: {
            const { talkId, voteId } = action.payload
            return changeTalkComments(state, talkId, (comments) =>
                comments.filter((comment) => comment.voteId !== voteId)
            )
        }
        case LOGOUT:
        case SELECT_PROJECT:
            return initState
        default:
            return state
    }
}
