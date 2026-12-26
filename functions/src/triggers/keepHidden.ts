import { FieldValue } from 'firebase-admin/firestore'
import {
    normalizeVoteTimestamps,
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_HIDDEN,
    Vote,
} from './models/vote'

const isShownAgain = (vote: Vote): boolean =>
    vote.voteData.status === VOTE_STATUS_ACTIVE && vote.isHiddenByModeration()

/**
 * Gives its hidden status back to a comment its author sent as active, so that
 * the moderation still lists it. The edit is kept. Read again first: it may
 * have been deleted, or shown by the organizers, since the event.
 */
export const keepHidden = async (
    firestoreDb: FirebaseFirestore.Firestore,
    voteRef: FirebaseFirestore.DocumentReference,
    vote: Vote
): Promise<void> => {
    if (!isShownAgain(vote)) {
        return
    }
    try {
        await firestoreDb.runTransaction(async (transaction) => {
            const current = await transaction.get(voteRef)
            if (
                current.exists &&
                isShownAgain(
                    new Vote(current.id, normalizeVoteTimestamps(current))
                )
            ) {
                transaction.update(voteRef, {
                    status: VOTE_STATUS_HIDDEN,
                    updatedAt: FieldValue.serverTimestamp(),
                })
            }
        })
    } catch (err) {
        console.error('Error keeping a comment hidden', err)
    }
}
