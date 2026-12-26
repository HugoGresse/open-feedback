import * as admin from 'firebase-admin'
import {
    hasSameTarget,
    normalizeVoteTimestamps,
    Vote,
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
} from './models/vote'
import { keepHidden } from './keepHidden'
import {
    onDocumentCreated,
    onDocumentUpdated,
} from 'firebase-functions/v2/firestore'
import { PUBLIC_VOTES_COLLECTION } from './models/talkComments'
import { readVoteItemType, VOTE_ITEM_TYPE_BOOLEAN } from './voteItemTypes'
import { writeTalkComments } from './writeTalkComments'

export const aggregateVotesCreate = onDocumentCreated(
    '/projects/{projectId}/userVotes/{voteId}',
    (event) => {
        const snapshot = event.data
        if (!snapshot) {
            return
        }
        const vote = new Vote(snapshot.id, normalizeVoteTimestamps(snapshot))
        if (!vote.isActive()) {
            return
        }
        return incrementVoteAggregate(
            admin.firestore(),
            event.params.projectId,
            vote
        )
    }
)

export const aggregateVotesUpdate = onDocumentUpdated(
    '/projects/{projectId}/userVotes/{voteId}',
    async (event) => {
        const change = event.data
        if (!change) {
            return
        }
        const firestoreDb = admin.firestore()
        const { projectId } = event.params
        const after = new Vote(
            change.after.id,
            normalizeVoteTimestamps(change.after)
        )
        const updates = getVoteUpdates(
            new Vote(change.before.id, normalizeVoteTimestamps(change.before)),
            after
        )
        // Applied one after the other, both may change the same talk
        for (const vote of updates) {
            await incrementVoteAggregate(firestoreDb, projectId, vote)
        }
        await keepHidden(firestoreDb, change.after.ref, after)
    }
)

/**
 * The votes to aggregate for an update of a user vote, from its state before
 * and after: only what it adds to the results, or removes from them. A vote
 * moved to another talk, item or text vote is removed from its previous one.
 */
export const getVoteUpdates = (before: Vote, after: Vote): Vote[] => {
    if (
        before.isActive() &&
        after.isActive() &&
        hasSameTarget(before.voteData, after.voteData)
    ) {
        // Every client write changes the document (updatedAt), only the edit
        // of a comment changes the results
        return after.isComment() ? [after] : []
    }
    // Removing a comment twice changes nothing, unlike a count. One hidden, then
    // edited by its author, may still be in the results.
    const isRemoved =
        before.isActive() ||
        (before.isComment() && before.voteData.status === VOTE_STATUS_ACTIVE)
    const removedVote = new Vote(before.id, {
        ...before.voteData,
        status: VOTE_STATUS_DELETED,
    })
    return [
        ...(isRemoved ? [removedVote] : []),
        ...(after.isActive() ? [after] : []),
    ]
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
        const projectRef = firestoreDb.collection('projects').doc(projectId)
        const talkRef = projectRef
            .collection(PUBLIC_VOTES_COLLECTION)
            .doc(String(talkId))
        if (!(await isCounted(projectRef, talkRef, vote))) {
            return
        }
        return await talkRef.set(vote.getVoteItemIncrementAggregation(), {
            merge: true,
        })
    } catch (err) {
        console.error('Error aggregating a vote', err)
        return err
    }
}

const isCounted = async (
    projectRef: FirebaseFirestore.DocumentReference,
    talkRef: FirebaseFirestore.DocumentReference,
    vote: Vote
): Promise<boolean> => {
    const { voteItemId } = vote.voteData
    const type = await readVoteItemType(projectRef, voteItemId)
    if (type) {
        return type === VOTE_ITEM_TYPE_BOOLEAN
    }
    // The event no longer has this vote item: only its count, if any, changes
    return typeof (await talkRef.get()).data()?.[voteItemId] === 'number'
}
