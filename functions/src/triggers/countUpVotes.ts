import type { Timestamp } from 'firebase-admin/firestore'
import { normalizeVoteTimestamps, Vote, type VoteData } from './models/vote'

/**
 * The up-votes stored for a comment, with the vote of its author. The query
 * locks them: one written after `plusCountedAt` is not in the count, and its
 * event is handled after it.
 */
export const countUpVotes = async (
    transaction: FirebaseFirestore.Transaction,
    projectRef: FirebaseFirestore.DocumentReference,
    comment: Vote
): Promise<{ plus: number; plusCountedAt: Timestamp }> => {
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

/** Whether the last count for the comment has this up-vote, or its withdrawal. */
export const isUpVoteCounted = (
    vote: Vote,
    comment: VoteData | undefined,
    writtenAt: Timestamp | undefined
): boolean =>
    vote.isTextPlusVote() &&
    !!comment?.plusCountedAt &&
    !!writtenAt &&
    writtenAt.valueOf() <= comment.plusCountedAt.valueOf()
