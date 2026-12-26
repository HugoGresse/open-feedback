import { FieldValue } from 'firebase-admin/firestore'
import { normalizeVoteTimestamps, Vote } from './models/vote'
import { TRANSACTION_OPTIONS } from './writeTalkComments'

const isStatusOutdated = (vote: Vote): boolean =>
    vote.getStatus() !== vote.voteData.status

/**
 * Gives the status decided by the organizers back to a comment its author
 * edited from an older page, so that the moderation lists it where it is. The
 * edit is kept. Read again first: the comment may have changed since the event.
 */
export const keepModeratedStatus = async (
    firestoreDb: FirebaseFirestore.Firestore,
    voteRef: FirebaseFirestore.DocumentReference,
    vote: Vote
): Promise<void> => {
    if (!isStatusOutdated(vote)) {
        return
    }
    try {
        await firestoreDb.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(voteRef)
            if (!snapshot.exists) {
                return
            }
            const current = new Vote(
                snapshot.id,
                normalizeVoteTimestamps(snapshot)
            )
            if (isStatusOutdated(current)) {
                transaction.update(voteRef, {
                    status: current.getStatus(),
                    updatedAt: FieldValue.serverTimestamp(),
                })
            }
        }, TRANSACTION_OPTIONS)
    } catch (err) {
        console.error('Error keeping the moderated status of a comment', err)
    }
}
