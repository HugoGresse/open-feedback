import type { DatedVoteSummary } from '../../../../functions/src/helpers/voteSummary.ts'
import {
    CLEAR_TALK_VOTES,
    type DashboardAction,
    type DashboardTalkVotes,
    GET_STORED_VOTE_SUMMARY_SUCCESS,
    GET_TALK_VOTES_SUCCESS,
    GET_VOTE_SUMMARY_ERROR,
    GET_VOTE_SUMMARY_START,
    GET_VOTE_SUMMARY_SUCCESS,
} from './dashboardActionTypes'
import { LOGOUT, type LogoutAction } from '../../auth/authActionTypes'

export interface AdminDashboardState {
    data: {
        talkVotes: Record<string, DashboardTalkVotes>
        voteSummary: DatedVoteSummary | null
    }
    talkVotesLoaded: boolean
    talkVotesError: string | null
    voteSummaryLoading: boolean
    voteSummaryError: string | null
}

const initState: AdminDashboardState = {
    data: {
        talkVotes: {},
        voteSummary: null,
    },
    talkVotesLoaded: false,
    talkVotesError: null,
    voteSummaryLoading: false,
    voteSummaryError: null,
}

export const adminDashboardReducer = (
    state: AdminDashboardState = initState,
    action: DashboardAction | LogoutAction
): AdminDashboardState => {
    switch (action.type) {
        case GET_TALK_VOTES_SUCCESS:
            return {
                ...state,
                data: {
                    ...state.data,
                    talkVotes: action.payload,
                },
                talkVotesLoaded: true,
            }
        case GET_VOTE_SUMMARY_START:
            return { ...state, voteSummaryLoading: true }
        case GET_STORED_VOTE_SUMMARY_SUCCESS:
            return {
                ...state,
                data: { ...state.data, voteSummary: action.payload },
            }
        case GET_VOTE_SUMMARY_SUCCESS:
            return {
                ...state,
                data: {
                    ...state.data,
                    voteSummary: action.payload,
                },
                voteSummaryLoading: false,
                voteSummaryError: null,
            }
        case GET_VOTE_SUMMARY_ERROR:
            return {
                ...state,
                voteSummaryLoading: false,
                voteSummaryError: action.payload,
            }
        case LOGOUT:
        case CLEAR_TALK_VOTES:
            return initState
        default:
            return state
    }
}
