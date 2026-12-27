import * as admin from 'firebase-admin'
import {
    hasSameTarget,
    normalizeVoteTimestamps,
    Vote,
    VOTE_STATUS_DELETED,
} from './models/vote'
import type { VoteItemAggregationChange } from './models/VoteItemAggregationChange'
import { isScaleCounts } from '../helpers/scaleVotes'
import { keepModeratedStatus } from './keepModeratedStatus'
import {
    onDocumentCreated,
    onDocumentUpdated,
} from 'firebase-functions/v2/firestore'
import { PUBLIC_VOTES_COLLECTION } from './models/talkComments'
import {
    readVoteItemType,
    VOTE_ITEM_TYPE_BOOLEAN,
    VOTE_ITEM_TYPE_SCALE,
} from './voteItemTypes'
import { type VoteChange, writeTalkComments } from './writeTalkComments'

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
            vote,
            { writtenAt: snapshot.updateTime }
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
        const before = new Vote(
            change.before.id,
            normalizeVoteTimestamps(change.before)
        )
        const voteChange: VoteChange = {
            writtenAt: change.after.updateTime,
            isShownAgain: after.isShownAgain(before),
        }
        const votes = getVoteUpdates(before, after)
        // Counts change together, so the results never miss a vote that moves
        const batch = votes.length > 1 ? firestoreDb.batch() : undefined
        // Applied one after the other, both may change the same talk
        for (const vote of votes) {
            await incrementVoteAggregate(
                firestoreDb,
                projectId,
                vote,
                voteChange,
                batch
            )
        }
        await batch?.commit()
        await keepModeratedStatus(firestoreDb, change.after.ref, after)
    }
)

/**
 * The votes to aggregate for an update of a user vote, from its state before
 * and after: only what it adds to the results, or removes from them. A vote
 * moved to another talk, item, text vote or step of a scale is removed from its
 * previous one.
 */
export const getVoteUpdates = (before: Vote, after: Vote): Vote[] => {
    if (
        after.isActive() &&
        hasSameTarget(before.voteData, after.voteData) &&
        (before.isActive() || after.isComment())
    ) {
        // Every client write changes the document (updatedAt), only the edit
        // of a comment changes the results. Another step of a scale is another
        // target.
        return after.isComment() ? [after] : []
    }
    // Removing a comment twice changes nothing, unlike a count: always done, in
    // case a previous removal failed
    const isRemoved = before.isActive() || before.isComment()
    const removedVote = new Vote(before.id, {
        ...before.voteData,
        status: VOTE_STATUS_DELETED,
    })
    return [
        ...(isRemoved ? [removedVote] : []),
        ...(after.isActive() ? [after] : []),
    ]
}

/**
 * `projectId` is the event the vote is stored in, not the one it names. A count
 * is left to `batch` when there is one.
 */
export const incrementVoteAggregate = async (
    firestoreDb: FirebaseFirestore.Firestore,
    projectId: string,
    vote: Vote,
    voteChange?: VoteChange,
    batch?: FirebaseFirestore.WriteBatch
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
                vote,
                voteChange
            )
        }
        const projectRef = firestoreDb.collection('projects').doc(projectId)
        const talkRef = projectRef
            .collection(PUBLIC_VOTES_COLLECTION)
            .doc(String(talkId))
        const change = await getCountChange(projectRef, talkRef, vote)
        if (Object.keys(change).length === 0) {
            return
        }
        if (batch) {
            batch.set(talkRef, change, { merge: true })
            return
        }
        return await talkRef.set(change, { merge: true })
    } catch (err) {
        console.error('Error aggregating a vote', err)
        return err
    }
}

const getCountChange = async (
    projectRef: FirebaseFirestore.DocumentReference,
    talkRef: FirebaseFirestore.DocumentReference,
    vote: Vote
): Promise<VoteItemAggregationChange> => {
    const { voteItemId } = vote.voteData
    const type = await readVoteItemType(projectRef, voteItemId)
    if (type === VOTE_ITEM_TYPE_BOOLEAN) {
        return vote.getVoteItemIncrementAggregation()
    }
    if (type === VOTE_ITEM_TYPE_SCALE) {
        return vote.getScaleAggregation()
    }
    if (type !== undefined) {
        return {}
    }
    // The event no longer has this vote item: only its count, if any, changes
    const votes = (await talkRef.get()).data()?.[voteItemId]
    if (isScaleCounts(votes)) {
        return vote.getScaleAggregation()
    }
    return typeof votes === 'number'
        ? vote.getVoteItemIncrementAggregation()
        : {}
}
