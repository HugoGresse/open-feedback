import type { Timestamp } from 'firebase-admin/firestore'
import {
    type AggregatedVote,
    getAggregatedTextVotes,
    type UpVoteCount,
} from './models/AggregatedVote'
import { normalizeVoteTimestamps, Vote } from './models/vote'

/**
 * The up-votes stored for a comment, with the vote of its author. An up-vote
 * written before `plusCountedAt` is in the count, even when its event is
 * handled after it.
 */
export const countUpVotes = async (
    transaction: FirebaseFirestore.Transaction,
    projectRef: FirebaseFirestore.DocumentReference,
    comment: Vote
): Promise<UpVoteCount> => {
    const { talkId, voteItemId } = comment.voteData
    // Only one filter: no composite index is needed
    const { docs, readTime } = await transaction.get(
        projectRef.collection('userVotes').where('voteId', '==', comment.id)
    )
    const upVotes = docs
        .map((doc) => new Vote(doc.id, normalizeVoteTimestamps(doc)))
        .filter(
            (vote) =>
                vote.isTextPlusVote() &&
                vote.isActive() &&
                vote.isValid() &&
                vote.voteData.talkId === talkId &&
                vote.voteData.voteItemId === voteItemId
        )
    return { plus: 1 + upVotes.length, plusCountedAt: readTime }
}

/** Whether the last count of the up-votes has this one, or its withdrawal. */
export const isUpVoteCounted = (
    vote: Vote,
    votes: AggregatedVote | undefined,
    writtenAt: Timestamp | undefined
): boolean => {
    const { voteItemId, voteId } = vote.voteData
    if (!vote.isTextPlusVote() || !voteId || !writtenAt) {
        return false
    }
    const countedAt = getAggregatedTextVotes(votes, voteItemId)?.[voteId]
        ?.plusCountedAt
    return !!countedAt && writtenAt.valueOf() <= countedAt.valueOf()
}
