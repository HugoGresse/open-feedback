import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import type { TFunction } from 'i18next'
import type { ScaleValue } from '../../../functions/src/helpers/scaleVotes'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_TYPE_SCALE,
} from '../../core/contants'
import type { Vote, VoteItem } from '../../core/models'
import { fireStoreMainInstance } from '../../firebase.ts'
import type { AppThunk } from '../../store'
import { getUserSelector } from '../auth/authSelectors'
import { INCREMENT_VOTE_LOCALLY } from '../project/projectActionTypes'
import { getProjectSelector } from '../project/projectSelectors'
import { trackUnvote, trackVote } from '../utils/track'
import { isVoteAllowed } from './actions/isVoteAllowed'
import {
    ADD_VOTE_BEFORE_SUCCESS,
    ADD_VOTE_ERROR,
    ADD_VOTE_SUCCESS,
} from './voteActionTypes'
import { getCurrentUserVotesSelector } from './voteSelectors'

interface PendingVote {
    /** The vote of the last write. */
    latest: Vote
    /** The vote as last known to be written, undefined when it never was. */
    saved: Vote | undefined
}

/**
 * The votes being written, by id. Firestore applies the writes of a document in
 * order, so an answer can change again meanwhile: only the end of the last
 * write tells which vote is the right one.
 */
const pendingVotes = new Map<string, PendingVote>()

const isCounted = (vote: Vote | undefined): vote is Vote =>
    vote?.status === VOTE_STATUS_ACTIVE && vote.value !== undefined

/** Saves the answer on a scale, or removes it with a null value. */
export const voteOnScale =
    (
        talkId: string,
        voteItem: VoteItem,
        value: ScaleValue | null,
        translate: TFunction
    ): AppThunk =>
    (dispatch, getState) => {
        const project = getProjectSelector(getState())!
        const projectId = project.id
        const userVotes = Object.values(
            getCurrentUserVotesSelector(getState())
        ).filter(
            (vote) => vote.talkId === talkId && vote.voteItemId === voteItem.id
        )
        // Two when another tab made one: the page shows the active one
        const currentVote = userVotes.find(isCounted) ?? userVotes[0]
        const currentValue = isCounted(currentVote) ? currentVote.value : null
        if (
            value === currentValue ||
            !isVoteAllowed(dispatch, getState, translate)
        ) {
            return
        }

        const userVotesRef = collection(
            fireStoreMainInstance,
            'projects',
            projectId,
            'userVotes'
        )
        const id = currentVote?.id ?? doc(userVotesRef).id
        const vote: Vote = {
            id,
            projectId,
            talkId,
            voteItemId: voteItem.id,
            userId: getUserSelector(getState())!.uid,
            // A removed vote keeps its value, for the functions to uncount it
            value: value ?? currentValue!,
            status: value === null ? VOTE_STATUS_DELETED : VOTE_STATUS_ACTIVE,
            createdAt: currentVote?.createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
        }
        const replaceLocally = (
            from: Vote | undefined,
            to: Vote | undefined
        ) => {
            const changes = [
                { vote: from, amount: -1 },
                { vote: to, amount: 1 },
            ]
            for (const { vote, amount } of changes) {
                if (isCounted(vote)) {
                    dispatch({
                        type: INCREMENT_VOTE_LOCALLY,
                        payload: { vote, amount },
                    })
                }
            }
        }

        const saved = pendingVotes.has(id)
            ? pendingVotes.get(id)?.saved
            : currentVote
        pendingVotes.set(id, { latest: vote, saved })
        dispatch({
            type: ADD_VOTE_BEFORE_SUCCESS,
            payload: { [id]: { ...vote, pending: true } },
        })
        replaceLocally(currentVote, vote)

        setDoc(doc(userVotesRef, id), vote, { merge: true })
            .then(() => {
                if (pendingVotes.get(id)?.latest === vote) {
                    pendingVotes.delete(id)
                    dispatch({
                        type: ADD_VOTE_SUCCESS,
                        payload: { voteId: id },
                    })
                } else {
                    const pendingVote = pendingVotes.get(id)
                    if (pendingVote) {
                        pendingVote.saved = vote
                    }
                }
                if (value === null) {
                    trackUnvote(project.name, projectId)
                } else {
                    trackVote(project.name, projectId, VOTE_TYPE_SCALE)
                }
            })
            .catch((error: unknown) => {
                const pendingVote = pendingVotes.get(id)
                if (pendingVote?.latest !== vote) {
                    return
                }
                pendingVotes.delete(id)
                dispatch({
                    type: ADD_VOTE_ERROR,
                    payload: {
                        error: `Unable to save the vote, ${error}`,
                        voteId: id,
                        voteToRestore: pendingVote.saved,
                    },
                })
                replaceLocally(vote, pendingVote.saved)
            })
    }
