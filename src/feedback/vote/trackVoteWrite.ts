import type { Vote } from '../../core/models'
import type { AppDispatch, RootState } from '../../store'
import { RESTORE_VOTE_RESULT } from '../project/projectActionTypes'
import {
    snapshotVoteResult,
    type VoteResultSnapshot,
} from '../project/voteResult'
import { ADD_VOTE_ERROR } from './voteActionTypes'

interface WrittenVote {
    /** Undefined when there is no vote. */
    vote: Vote | undefined
    /** The results with this vote. */
    result: VoteResultSnapshot
}

/** The votes being written, by id. */
const writtenVotes = new Map<
    string,
    {
        inFlight: number
        /** The last write. */
        last: WrittenVote
        /** What Firestore holds. */
        saved: WrittenVote
    }
>()

/**
 * Follows the write of a vote. The user can change a vote again before it is
 * saved, and Firestore applies the writes of a document in order: only the end
 * of the last one tells which vote the page should show.
 *
 * To call before the vote is shown, for the results to be read without it.
 * @param vote the vote as written
 * @param replacedVote the vote it replaces in the store
 * @param getState
 * @returns the function to call when the write ends
 */
export const trackVoteWrite = (
    vote: Vote,
    replacedVote: Vote | undefined,
    getState: () => RootState
) => {
    const result = snapshotVoteResult(getState().project, vote)
    const replaced = { vote: replacedVote, result }
    const writtenVote = writtenVotes.get(vote.id) ?? {
        inFlight: 0,
        last: replaced,
        saved: replaced,
    }
    // The results show the previous write until this one is shown
    writtenVote.last.result = result
    const written: WrittenVote = { vote, result }
    writtenVote.last = written
    writtenVote.inFlight++
    writtenVotes.set(vote.id, writtenVote)

    return (isSaved: boolean) => {
        if (isSaved) {
            writtenVote.saved = written
        }
        writtenVote.inFlight--
        const isLastWrite = writtenVote.inFlight === 0
        if (isLastWrite) {
            writtenVotes.delete(vote.id)
        }
        return { isLastWrite, saved: writtenVote.saved }
    }
}

/** Firestore refused the write of a vote: shows what it holds again. */
export const endRefusedWrite = (
    dispatch: AppDispatch,
    vote: Vote,
    endWrite: ReturnType<typeof trackVoteWrite>,
    error: unknown
) => {
    const { isLastWrite, saved } = endWrite(false)
    if (!isLastWrite) {
        return
    }
    dispatch({
        type: ADD_VOTE_ERROR,
        payload: {
            error: `Unable to save the vote, ${error}`,
            voteId: vote.id,
            // A re-used vote document stays in the user votes
            voteToRestore: saved.vote,
        },
    })
    dispatch({
        type: RESTORE_VOTE_RESULT,
        payload: { vote, snapshot: saved.result },
    })
}
