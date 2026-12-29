import {
    ADD_VOTE_BEFORE_SUCCESS,
    ADD_VOTE_SUCCESS,
    DELETE_VOTE_LOAD_ERROR,
    DELETE_VOTE_POST_ERROR,
    GET_USER_VOTES_ERROR,
    GET_USER_VOTES_SUCCESS,
    REMOVE_VOTE_BEFORE_SUCCESS,
    REMOVE_VOTE_SUCCESS,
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
    where,
} from 'firebase/firestore'
import { fireStoreMainInstance } from '../../firebase.ts'
import { getUserSelector } from '../auth/authSelectors'
import { getProjectSelector } from '../project/projectSelectors'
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
import {
    dateUndatedVote,
    endRefusedWrite,
    getCreationDate,
    trackVoteWrite,
} from './trackVoteWrite'
import { isVoteAllowed } from './actions/isVoteAllowed'
import type { TFunction } from 'i18next'
import type { Vote, VoteItem, VotesMap } from '../../core/models'
import type { AppThunk } from '../../store'

// The thunks below run from the Talk page: the project is loaded and the
// user logged in (`!` on their selectors).

/**
 * @param talkId
 * @param voteItem
 * @param data the text of a text vote
 * @param translate
 * @param shownVote the comment to edit, as the user may have several
 */
export const voteFor = (
    talkId: string,
    voteItem: VoteItem,
    data: string | null,
    translate: TFunction,
    shownVote?: Vote
): AppThunk => {
    return (dispatch, getState) => {
        if (!isVoteAllowed(dispatch, getState, translate)) {
            return
        }

        const project = getProjectSelector(getState())!
        const projectId = project.id

        // The store entry, shownVote may be an older copy
        const editedVote: Vote | undefined =
            shownVote && getCurrentUserVotesSelector(getState())[shownVote.id]
        const [id, existingVote] = editedVote
            ? [editedVote.id, editedVote]
            : getVoteId(voteItem, projectId, getState, data)
        // Editing a comment hidden by the moderation keeps it hidden
        const isHidden = existingVote?.status === VOTE_STATUS_HIDDEN

        const voteContent: Vote = {
            projectId: projectId,
            talkId: talkId,
            voteItemId: voteItem.id,
            id: id,
            ...getCreationDate(existingVote),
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

        const { writeId, endWrite } = trackVoteWrite(voteContent, existingVote)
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
                    writeId,
                },
            })
        }

        const voteRef = doc(
            fireStoreMainInstance,
            'projects',
            projectId,
            'userVotes',
            id
        )
        setDoc(voteRef, voteContent, { merge: true })
            .then(() => {
                if (endWrite(true).isLastWrite) {
                    dispatch({
                        type: ADD_VOTE_SUCCESS,
                        payload: {
                            voteId: id,
                        },
                    })
                    dateUndatedVote(voteRef, voteContent)
                }
                trackVote(project.name, projectId, voteItem.type)
            })
            .catch((error: unknown) =>
                endRefusedWrite(dispatch, voteContent, endWrite, error)
            )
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
        const { writeId, endWrite } = trackVoteWrite(
            { ...previousVote, status: VOTE_STATUS_DELETED },
            previousVote
        )

        dispatch({
            type: REMOVE_VOTE_BEFORE_SUCCESS,
            payload: voteToDelete,
        })

        dispatch({
            type: INCREMENT_VOTE_LOCALLY,
            payload: {
                vote: voteToDelete,
                amount: -1,
                writeId,
            },
        })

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
            .catch((error: unknown) =>
                endRefusedWrite(dispatch, previousVote, endWrite, error)
            )
    }
}

export const getVotes = (): AppThunk => {
    return (dispatch, getState) => {
        const userId = getUserSelector(getState())!.uid
        // Another tab can sign the user out, or another user in, meanwhile
        const isFormerUser = () => getUserSelector(getState())?.uid !== userId
        getDocs(
            query(
                collection(
                    fireStoreMainInstance,
                    'projects',
                    getProjectSelector(getState())!.id,
                    'userVotes'
                ),
                where('userId', '==', userId)
            )
        )
            .then((voteSnapshot) => {
                if (isFormerUser()) {
                    return
                }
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
                if (isFormerUser()) {
                    return
                }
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
