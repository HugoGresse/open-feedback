import { type FirestoreError, Timestamp } from 'firebase/firestore'
import {
    GET_PROJECT_ERROR,
    GET_PROJECT_NOTFOUND,
    GET_PROJECT_SUCCESS,
    GET_PROJECT_VOTE_RESULT_ERROR,
    GET_PROJECT_VOTE_RESULT_SUCCESS,
    INCREMENT_VOTE_LOCALLY,
    type ProjectAction,
    SET_SELECTED_DATE,
    UNDO_VOTES_LOCALLY,
} from './projectActionTypes'
import {
    ADD_VOTE_SUCCESS,
    type AddVoteSuccessAction,
} from '../vote/voteActionTypes'
import { changeVoteResult, type LocalVoteChange } from './voteResult'
import type { Project, ProjectTalkVotes, TalkVotes } from '../../core/models'

/** Placeholder held until the project is loaded (`id` is null). */
export interface UnloadedProject {
    id: null
    contact: null
    favicon: null
    firebaseConfig: null
    logoSmall: null
    name: null
    voteItems: null
    chipColors: string[]
}

export interface ProjectState {
    project: Project | UnloadedProject
    /** The results to show, with the votes of the user not saved yet. */
    talkVotes: ProjectTalkVotes | null
    /** The results as last loaded. */
    loadedTalkVotes: ProjectTalkVotes
    /** The changes shown on top of the loaded results, by talk. */
    localVoteChanges: Record<string, LocalVoteChange[]>
    selectedDate: string
    projectLoadError: string | null
    projectLoadNotFound?: boolean
    projectVotesError: FirestoreError | null
}

const initState: ProjectState = {
    project: {
        id: null,
        contact: null,
        favicon: null,
        firebaseConfig: null,
        logoSmall: null,
        name: null,
        voteItems: null,
        chipColors: [],
    },
    talkVotes: null,
    loadedTalkVotes: {},
    localVoteChanges: {},
    selectedDate: '',
    projectLoadError: null,
    projectVotesError: null,
}

export const projectReducer = (
    state: ProjectState = initState,
    action: ProjectAction | AddVoteSuccessAction
): ProjectState => {
    switch (action.type) {
        case GET_PROJECT_SUCCESS:
            return {
                ...state,
                project: {
                    ...action.payload,
                },
            }

        case GET_PROJECT_VOTE_RESULT_SUCCESS:
            return {
                ...state,
                talkVotes: {
                    ...state.talkVotes,
                    [action.payload.id]: action.payload,
                },
                loadedTalkVotes: {
                    ...state.loadedTalkVotes,
                    [action.payload.id]: action.payload,
                },
                localVoteChanges: {
                    ...state.localVoteChanges,
                    [action.payload.id]: [],
                },
            }
        case ADD_VOTE_SUCCESS: {
            // Only useful for Text votes
            return {
                ...state,
            }
        }
        case INCREMENT_VOTE_LOCALLY: {
            const { talkId } = action.payload.vote
            const change = { ...action.payload, shownAt: Timestamp.now() }
            return {
                ...state,
                talkVotes: {
                    ...state.talkVotes,
                    [talkId]: changeVoteResult(
                        state.talkVotes?.[talkId],
                        change
                    ),
                },
                localVoteChanges: {
                    ...state.localVoteChanges,
                    [talkId]: [
                        ...(state.localVoteChanges[talkId] ?? []),
                        change,
                    ],
                },
            }
        }
        case UNDO_VOTES_LOCALLY: {
            const { talkId, writeIds } = action.payload
            const changes = state.localVoteChanges[talkId] ?? []
            const keptChanges = changes.filter(
                ({ writeId }) => !writeIds.includes(writeId)
            )
            if (keptChanges.length === changes.length) {
                // Results loaded since never had the refused votes
                return state
            }
            const { [talkId]: _, ...talkVotes } = state.talkVotes ?? {}
            const results = keptChanges.reduce<TalkVotes | undefined>(
                changeVoteResult,
                state.loadedTalkVotes[talkId]
            )
            return {
                ...state,
                talkVotes: results
                    ? { ...talkVotes, [talkId]: results }
                    : talkVotes,
                localVoteChanges: {
                    ...state.localVoteChanges,
                    [talkId]: keptChanges,
                },
            }
        }
        case GET_PROJECT_VOTE_RESULT_ERROR:
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.error(action.payload)
            return {
                ...state,
                projectVotesError: action.payload,
            }
        case GET_PROJECT_NOTFOUND:
            return {
                ...state,
                projectLoadNotFound: true,
            }
        case GET_PROJECT_ERROR:
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.error(action.payload)
            return {
                ...state,
                projectLoadError: action.payload,
            }

        case SET_SELECTED_DATE:
            return {
                ...state,
                selectedDate: action.payload.date,
            }
        default:
            return state
    }
}
