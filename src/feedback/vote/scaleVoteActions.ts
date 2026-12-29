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
    dateUndatedVote,
    endRefusedWrite,
    getCreationDate,
    trackVoteWrite,
} from './trackVoteWrite'
import { ADD_VOTE_BEFORE_SUCCESS, ADD_VOTE_SUCCESS } from './voteActionTypes'
import { getCurrentUserVotesSelector } from './voteSelectors'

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
            ...getCreationDate(currentVote),
            updatedAt: serverTimestamp(),
        }
        const { writeId, endWrite } = trackVoteWrite(vote, currentVote)
        dispatch({
            type: ADD_VOTE_BEFORE_SUCCESS,
            payload: { [id]: { ...vote, pending: true } },
        })
        const changes = [
            { vote: currentVote, amount: -1 },
            { vote, amount: 1 },
        ] as const
        for (const { vote, amount } of changes) {
            if (isCounted(vote)) {
                dispatch({
                    type: INCREMENT_VOTE_LOCALLY,
                    payload: { vote, amount, writeId },
                })
            }
        }

        const voteRef = doc(userVotesRef, id)
        setDoc(voteRef, vote, { merge: true })
            .then(() => {
                if (endWrite(true).isLastWrite) {
                    dispatch({
                        type: ADD_VOTE_SUCCESS,
                        payload: { voteId: id },
                    })
                    dateUndatedVote(voteRef, vote)
                }
                if (value === null) {
                    trackUnvote(project.name, projectId)
                } else {
                    trackVote(project.name, projectId, VOTE_TYPE_SCALE)
                }
            })
            .catch((error: unknown) =>
                endRefusedWrite(dispatch, vote, endWrite, error)
            )
    }
