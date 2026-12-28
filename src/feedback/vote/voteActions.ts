import {
    ADD_VOTE_BEFORE_SUCCESS,
    ADD_VOTE_ERROR,
    ADD_VOTE_SUCCESS,
    DELETE_VOTE_LOAD_ERROR,
    DELETE_VOTE_POST_ERROR,
    GET_USER_VOTES_ERROR,
    GET_USER_VOTES_SUCCESS,
    REMOVE_VOTE_BEFORE_SUCCESS,
    REMOVE_VOTE_SUCCESS,
    UPDATE_VOTE_ERROR,
    UPDATE_VOTE_SUCCESS,
    type VoteAction,
} from './voteActionTypes'
import {
    collection,
    doc,
    type FirestoreError,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
} from 'firebase/firestore'
import { fireStoreMainInstance } from '../../firebase.ts'
import { getUserSelector } from '../auth/authSelectors'
import {
    getProjectSelector,
    getProjectVoteResultsSelector,
} from '../project/projectSelectors'
import { asTextVotes } from '../project/projectReducer'
import { getCurrentUserVotesSelector } from './voteSelectors'
import { INCREMENT_VOTE_LOCALLY } from '../project/projectActionTypes'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_STATUS_HIDDEN,
    VOTE_TYPE_TEXT,
} from '../../core/contants'
import { trackUnvote, trackVote } from '../utils/track'
import { getVoteId } from './getVoteId'
import { trackVoteWrite } from './trackVoteWrite'
import { isVoteAllowed } from './actions/isVoteAllowed'
import type { TFunction } from 'i18next'
import type {
    AggregatedTextVote,
    Vote,
    VoteItem,
    VotesMap,
} from '../../core/models'
import type { AppThunk } from '../../store'

// The thunks below run from the Talk page: the project is loaded and the
// user logged in (`!` on their selectors).

export const voteFor = (
    talkId: string,
    voteItem: VoteItem,
    data: string | null,
    translate: TFunction
): AppThunk => {
    return (dispatch, getState) => {
        if (!isVoteAllowed(dispatch, getState, translate)) {
            return
        }

        const project = getProjectSelector(getState())!
        const projectId = project.id

        const [id, existingVote] = getVoteId(
            voteItem,
            projectId,
            getState,
            data
        )
        // Editing a comment hidden by the moderation keeps it hidden
        const isHidden = existingVote?.status === VOTE_STATUS_HIDDEN

        const voteContent: Vote = {
            projectId: projectId,
            talkId: talkId,
            voteItemId: voteItem.id,
            id: id,
            createdAt: existingVote
                ? existingVote.createdAt
                : serverTimestamp(),
            updatedAt: serverTimestamp(),
            userId: getUserSelector(getState())!.uid,
            status: isHidden ? VOTE_STATUS_HIDDEN : VOTE_STATUS_ACTIVE,
        }

        if (voteItem.type === VOTE_TYPE_TEXT) {
            // A text vote item always sends the text
            voteContent.text = data!.trim()
            if (voteContent.text.length === 0) {
                return
            }
        }

        dispatch({
            type: ADD_VOTE_BEFORE_SUCCESS,
            payload: {
                [voteContent.id]: {
                    ...voteContent,
                    pending: true,
                },
            },
        })

        if (!isHidden) {
            dispatch({
                type: INCREMENT_VOTE_LOCALLY,
                payload: {
                    vote: voteContent,
                    amount: 1,
                },
            })
        }

        const endWrite = trackVoteWrite(voteContent, existingVote)
        setDoc(
            doc(fireStoreMainInstance, 'projects', projectId, 'userVotes', id),
            voteContent,
            { merge: true }
        )
            .then(() => {
                if (endWrite(true).isLastWrite) {
                    dispatch({
                        type: ADD_VOTE_SUCCESS,
                        payload: {
                            voteId: id,
                        },
                    })
                }
                trackVote(project.name, projectId, voteItem.type)
            })
            .catch((error: unknown) => {
                const { isLastWrite, savedVote } = endWrite(false)
                if (!isLastWrite) {
                    return
                }
                dispatch({
                    type: ADD_VOTE_ERROR,
                    payload: {
                        error: `Unable to save the vote, ${error}`,
                        voteId: voteContent.id,
                        // A re-used vote document stays in the user votes
                        voteToRestore: savedVote,
                    },
                })

                if (isHidden) {
                    return
                }
                if (savedVote?.status !== VOTE_STATUS_ACTIVE) {
                    dispatch({
                        type: INCREMENT_VOTE_LOCALLY,
                        payload: { vote: voteContent, amount: -1 },
                    })
                } else if (savedVote.text) {
                    // A failed edit puts the previous text back
                    dispatch({
                        type: INCREMENT_VOTE_LOCALLY,
                        payload: { vote: savedVote, amount: 1 },
                    })
                }
            })
    }
}

export const removeVote = (
    voteToDelete: Vote,
    translate: TFunction
): AppThunk => {
    return (dispatch, getState) => {
        // The store entry, voteToDelete may be an older copy
        const previousVote: Vote | undefined = getCurrentUserVotesSelector(
            getState()
        )[voteToDelete.id]
        if (!previousVote) {
            // It failed to save: nothing to delete
            return
        }
        if (previousVote.pending) {
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.info(
                'Unable to delete vote as it has not been writed on the database'
            )
            return
        }

        if (!isVoteAllowed(dispatch, getState, translate)) {
            return
        }

        const project = getProjectSelector(getState())!
        const removedTextVote: AggregatedTextVote | undefined = asTextVotes(
            getProjectVoteResultsSelector(getState())?.[voteToDelete.talkId]?.[
                voteToDelete.voteItemId
            ]
        )[voteToDelete.id]

        dispatch({
            type: REMOVE_VOTE_BEFORE_SUCCESS,
            payload: voteToDelete,
        })

        dispatch({
            type: INCREMENT_VOTE_LOCALLY,
            payload: {
                vote: voteToDelete,
                amount: -1,
            },
        })

        const endWrite = trackVoteWrite(
            { ...previousVote, status: VOTE_STATUS_DELETED },
            previousVote
        )
        setDoc(
            doc(
                fireStoreMainInstance,
                'projects',
                getProjectSelector(getState())!.id,
                'userVotes',
                voteToDelete.id
            ),
            {
                status: VOTE_STATUS_DELETED,
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        )
            .then(() => {
                if (endWrite(true).isLastWrite) {
                    dispatch({
                        type: REMOVE_VOTE_SUCCESS,
                        payload: voteToDelete,
                    })
                }
                trackUnvote(project.name, project.id)
            })
            .catch((error: unknown) => {
                const { isLastWrite, savedVote } = endWrite(false)
                if (!isLastWrite) {
                    return
                }
                dispatch({
                    type: ADD_VOTE_ERROR,
                    payload: {
                        error: `Unable to save the vote, ${error}`,
                        voteId: voteToDelete.id,
                        voteToRestore: savedVote,
                    },
                })

                // A comment hidden by the moderation is not in the results,
                // nor is one not aggregated yet
                if (
                    savedVote?.status !== VOTE_STATUS_ACTIVE ||
                    (savedVote.text && !removedTextVote)
                ) {
                    return
                }

                dispatch({
                    type: INCREMENT_VOTE_LOCALLY,
                    payload: {
                        vote: savedVote,
                        amount: 1,
                        removedTextVote,
                    },
                })
            })
    }
}

export const updateVote =
    (vote: Vote, data: string, translate: TFunction): AppThunk =>
    (dispatch, getState) => {
        if (
            !isVoteAllowed(dispatch, getState, translate) ||
            data.trim().length === 0
        ) {
            return
        }

        dispatch({
            type: INCREMENT_VOTE_LOCALLY,
            payload: {
                vote: {
                    ...vote,
                    text: data.trim(),
                },
            },
        })

        updateDoc(
            doc(
                fireStoreMainInstance,
                'projects',
                getProjectSelector(getState())!.id,
                'userVotes',
                vote.id
            ),
            {
                text: data,
                updatedAt: serverTimestamp(),
            }
        )
            .then(() => {
                dispatch({
                    type: UPDATE_VOTE_SUCCESS,
                    payload: {
                        vote: {
                            [vote.id]: {
                                ...vote,
                                text: data,
                            },
                        },
                    },
                })
            })
            .catch((error: Error) => {
                dispatch({
                    type: UPDATE_VOTE_ERROR,
                    payload: {
                        error: error.toString(),
                        voteId: vote.id,
                    },
                })
            })
    }

export const getVotes = (): AppThunk => {
    return (dispatch, getState) => {
        getDocs(
            query(
                collection(
                    fireStoreMainInstance,
                    'projects',
                    getProjectSelector(getState())!.id,
                    'userVotes'
                ),
                where('userId', '==', getUserSelector(getState())!.uid)
            )
        )
            .then((voteSnapshot) => {
                const votes: VotesMap = {}
                voteSnapshot.forEach((doc) => {
                    // Firestore boundary: userVotes documents are votes.
                    votes[doc.id] = doc.data() as Vote
                    votes[doc.id].id = doc.id
                })
                dispatch({
                    type: GET_USER_VOTES_SUCCESS,
                    payload: votes,
                })
            })
            .catch((error: FirestoreError) => {
                dispatch({
                    type: GET_USER_VOTES_ERROR,
                    payload: error,
                })
            })
    }
}

export const removeVotePostError = (): VoteAction => ({
    type: DELETE_VOTE_POST_ERROR,
})

export const removeVoteLoadError = (): VoteAction => ({
    type: DELETE_VOTE_LOAD_ERROR,
})
