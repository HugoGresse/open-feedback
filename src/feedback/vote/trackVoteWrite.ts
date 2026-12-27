import type { Vote } from '../../core/models'

/** The votes being written, by id. */
const writtenVotes = new Map<
    string,
    {
        inFlight: number
        /** The vote Firestore holds, undefined when it has none. */
        savedVote: Vote | undefined
    }
>()

/**
 * Follows the write of a vote. The user can change a vote again before it is
 * saved, and Firestore applies the writes of a document in order: only the end
 * of the last one tells which vote the page should show.
 * @param vote the vote as written
 * @param replacedVote the vote it replaces in the store
 * @returns the function to call when the write ends
 */
export const trackVoteWrite = (vote: Vote, replacedVote: Vote | undefined) => {
    const writtenVote = writtenVotes.get(vote.id) ?? {
        inFlight: 0,
        savedVote: replacedVote,
    }
    writtenVote.inFlight++
    writtenVotes.set(vote.id, writtenVote)

    return (isSaved: boolean) => {
        if (isSaved) {
            writtenVote.savedVote = vote
        }
        writtenVote.inFlight--
        const isLastWrite = writtenVote.inFlight === 0
        if (isLastWrite) {
            writtenVotes.delete(vote.id)
        }
        return { isLastWrite, savedVote: writtenVote.savedVote }
    }
}
