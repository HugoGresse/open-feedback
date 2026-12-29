import {
    type DocumentReference,
    getDoc,
    serverTimestamp,
    setDoc,
    Timestamp,
} from 'firebase/firestore'
import type { Vote } from '../../core/models'
import type { AppDispatch } from '../../store'
import { UNDO_VOTES_LOCALLY } from '../project/projectActionTypes'
import { ADD_VOTE_ERROR } from './voteActionTypes'

/** The votes being written, by id. */
const writtenVotes = new Map<
    string,
    {
        inFlight: number
        /** The vote Firestore holds, undefined when there is none. */
        savedVote: Vote | undefined
        /** The writes made since the last saved one. */
        unsavedWriteIds: number[]
    }
>()

let lastWriteId = 0

/**
 * The creation date to write with a vote, to call before `trackVoteWrite`.
 * A vote made since the page loaded has no known date: once Firestore holds
 * it, the date is left out, as `serverTimestamp()` would replace it.
 * @param replacedVote the vote it replaces in the store
 */
export const getCreationDate = (
    replacedVote: Vote | undefined
): Pick<Vote, 'createdAt'> => {
    const writtenVote = replacedVote && writtenVotes.get(replacedVote.id)
    if (!replacedVote || (writtenVote && !writtenVote.savedVote)) {
        // The first write may still be refused
        return { createdAt: serverTimestamp() }
    }
    const { createdAt } = replacedVote
    return createdAt instanceof Timestamp ? { createdAt } : {}
}

/**
 * Dates the document of a saved vote when it has no creation date: the
 * organizers can delete the votes without the page knowing, and a write
 * without the date then makes the document again. The dashboard only counts
 * dated votes.
 * @param voteRef
 * @param vote the vote as written
 */
export const dateUndatedVote = async (
    voteRef: DocumentReference,
    vote: Vote
) => {
    if (vote.createdAt) {
        return
    }
    try {
        const snapshot = await getDoc(voteRef)
        if (snapshot.exists() && snapshot.get('createdAt') === undefined) {
            await setDoc(
                voteRef,
                { createdAt: serverTimestamp() },
                { merge: true }
            )
        }
    } catch (error) {
        // The vote itself is saved: nothing to tell the user
        // biome-ignore lint/suspicious/noConsole: intentional log
        console.warn('Unable to check the date of the vote', error)
    }
}

/**
 * Follows the write of a vote. The user can change a vote again before it is
 * saved, and Firestore applies the writes of a document in order: only the end
 * of the last one tells which vote the page should show.
 * @param vote the vote as written
 * @param replacedVote the vote it replaces in the store
 * @returns the id of the write, for its changes to the results, and the
 * function to call when it ends
 */
export const trackVoteWrite = (vote: Vote, replacedVote: Vote | undefined) => {
    const writeId = ++lastWriteId
    const writtenVote = writtenVotes.get(vote.id) ?? {
        inFlight: 0,
        savedVote: replacedVote,
        unsavedWriteIds: [],
    }
    writtenVote.inFlight++
    writtenVote.unsavedWriteIds.push(writeId)
    writtenVotes.set(vote.id, writtenVote)

    const endWrite = (isSaved: boolean) => {
        if (isSaved) {
            writtenVote.savedVote = vote
            writtenVote.unsavedWriteIds = writtenVote.unsavedWriteIds.filter(
                (id) => id > writeId
            )
        }
        writtenVote.inFlight--
        const isLastWrite = writtenVote.inFlight === 0
        if (isLastWrite) {
            writtenVotes.delete(vote.id)
        }
        const { savedVote, unsavedWriteIds } = writtenVote
        return { isLastWrite, savedVote, unsavedWriteIds }
    }
    return { writeId, endWrite }
}

/** Firestore refused the write of a vote: shows what it holds again. */
export const endRefusedWrite = (
    dispatch: AppDispatch,
    vote: Vote,
    endWrite: ReturnType<typeof trackVoteWrite>['endWrite'],
    error: unknown
) => {
    const { isLastWrite, savedVote, unsavedWriteIds } = endWrite(false)
    if (!isLastWrite) {
        return
    }
    dispatch({
        type: ADD_VOTE_ERROR,
        payload: {
            error: `Unable to save the vote, ${error}`,
            voteId: vote.id,
            // A re-used vote document stays in the user votes
            voteToRestore: savedVote,
        },
    })
    dispatch({
        type: UNDO_VOTES_LOCALLY,
        payload: { talkId: vote.talkId, writeIds: unsavedWriteIds },
    })
}
