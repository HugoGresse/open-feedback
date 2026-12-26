import * as admin from 'firebase-admin'
import {
    hasSameTarget,
    normalizeVoteTimestamps,
    Vote,
    VOTE_STATUS_DELETED,
} from './models/vote'
import {
    onDocumentCreated,
    onDocumentUpdated,
} from 'firebase-functions/v2/firestore'
import { PUBLIC_VOTES_COLLECTION } from './models/talkComments'
import { writeTalkComments } from './writeTalkComments'

export const aggregateVotesCreate = onDocumentCreated(
    '/projects/{projectId}/userVotes/{voteId}',
    (event) => {
        const snapshot = event.data
        if (!snapshot) {
            return
        }
        return incrementVoteAggregate(
            admin.firestore(),
            event.params.projectId,
            new Vote(snapshot.id, normalizeVoteTimestamps(snapshot))
        )
    }
)

export const aggregateVotesUpdate = onDocumentUpdated(
    '/projects/{projectId}/userVotes/{voteId}',
    (event) => {
        const change = event.data
        if (!change) {
            return
        }
        const firestoreDb = admin.firestore()
        const { projectId } = event.params
        // Applied one after the other, both may change the same talk
        return getVoteUpdates(
            new Vote(change.before.id, normalizeVoteTimestamps(change.before)),
            new Vote(change.after.id, normalizeVoteTimestamps(change.after))
        ).reduce<Promise<unknown>>(
            (previous, vote) =>
                previous.then(() =>
                    incrementVoteAggregate(firestoreDb, projectId, vote)
                ),
            Promise.resolve()
        )
    }
)

/**
 * The votes to aggregate for an update of a user vote, from its state before
 * and after. Every client write changes the document (updatedAt), so an
 * update that changes neither the status nor what the vote targets is not
 * counted again, and a vote moved to another talk, item or text vote is
 * removed from its previous one.
 */
export const getVoteUpdates = (before: Vote, after: Vote): Vote[] => {
    if (!hasSameTarget(before.voteData, after.voteData)) {
        const removedVote = new Vote(before.id, {
            ...before.voteData,
            status: VOTE_STATUS_DELETED,
        })
        return [
            ...(before.isActive() ? [removedVote] : []),
            ...(after.isActive() ? [after] : []),
        ]
    }
    if (before.voteData.status !== after.voteData.status) {
        return [after]
    }
    // Same status: only the edit of an active text vote changes the results
    if (after.isActive() && after.isTextVoteItem() && !after.isTextPlusVote()) {
        return [after]
    }
    return []
}

/** `projectId` is the event the vote is stored in, not the one it names. */
export const incrementVoteAggregate = async (
    firestoreDb: FirebaseFirestore.Firestore,
    projectId: string,
    vote: Vote
) => {
    if (!vote?.isValid()) {
        console.error('newVotes ids are not valid', JSON.stringify(vote))
        return
    }

    const { talkId } = vote.voteData
    try {
        if (vote.isTextVoteItem()) {
            return await writeTalkComments(
                firestoreDb,
                projectId,
                String(talkId),
                vote
            )
        }
        return await firestoreDb
            .collection('projects')
            .doc(projectId)
            .collection(PUBLIC_VOTES_COLLECTION)
            .doc(String(talkId))
            .set(vote.getVoteItemIncrementAggregation(), { merge: true })
    } catch (err) {
        console.error('Error aggregating a vote', err)
        return err
    }
}
