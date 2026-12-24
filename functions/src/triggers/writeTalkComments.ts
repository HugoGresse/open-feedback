import { FieldValue } from 'firebase-admin/firestore'
import type { AggregatedVote } from './models/AggregatedVote'
import {
    getComments,
    getTextVoteItemIds,
    mergeComments,
    PRIVATE_VOTES_COLLECTION,
    PUBLIC_VOTES_COLLECTION,
} from './models/talkComments'
import type { Vote } from './models/vote'

/**
 * Applies a text vote to the comments of a talk, first moving them to the
 * document the `privateComments` setting of the event asks for when they are
 * not in it yet. Without a vote, only moves them.
 *
 * Reading the event in the transaction locks it: the setting cannot change
 * before the comments are written, so a switch always sees them. The talk
 * documents are only locked for a move, to keep votes on a busy talk cheap.
 */
export const writeTalkComments = (
    firestoreDb: FirebaseFirestore.Firestore,
    projectId: string,
    talkId: string,
    vote?: Vote
): Promise<void> => {
    const projectRef = firestoreDb.collection('projects').doc(projectId)
    const publicRef = projectRef.collection(PUBLIC_VOTES_COLLECTION).doc(talkId)
    const privateRef = projectRef
        .collection(PRIVATE_VOTES_COLLECTION)
        .doc(talkId)

    return firestoreDb.runTransaction(async (transaction) => {
        const project = await transaction.get(projectRef)
        if (!project.exists) {
            return
        }
        const isPrivate = Boolean(project.data()?.privateComments)
        const [target, source] = isPrivate
            ? [privateRef, publicRef]
            : [publicRef, privateRef]

        // The source first: once it has no comments, they are all in the target
        const sourceVotes = (await source.get()).data()
        let targetVotes: AggregatedVote | undefined
        if (getTextVoteItemIds(sourceVotes).length > 0) {
            const [targetDoc, sourceDoc] = await transaction.getAll(
                target,
                source
            )
            const comments = getComments(sourceDoc.data())
            targetVotes = mergeComments(targetDoc.data(), comments)
            if (Object.keys(comments).length > 0) {
                transaction.set(target, comments, { merge: true })
            }
            if (isPrivate) {
                transaction.set(
                    source,
                    Object.fromEntries(
                        getTextVoteItemIds(sourceDoc.data()).map(
                            (voteItemId) => [voteItemId, FieldValue.delete()]
                        )
                    ),
                    { merge: true }
                )
            } else {
                transaction.delete(source)
            }
        } else if (vote) {
            targetVotes = (await target.get()).data()
        }

        const change = vote?.getVoteItemIncrementAggregation(targetVotes) ?? {}
        if (Object.keys(change).length > 0) {
            transaction.set(target, change, { merge: true })
        }
    })
}
