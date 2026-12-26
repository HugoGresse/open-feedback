import { FieldValue, type Timestamp } from 'firebase-admin/firestore'
import { countUpVotes, isUpVoteCounted } from './countUpVotes'
import {
    type AggregatedVote,
    getAggregatedTextVotes,
} from './models/AggregatedVote'
import {
    getComments,
    getTextVoteItemIds,
    hasComments,
    mergeComments,
    PRIVATE_VOTES_COLLECTION,
    PUBLIC_VOTES_COLLECTION,
} from './models/talkComments'
import {
    getLatestTextVote,
    normalizeVoteTimestamps,
    type Vote,
} from './models/vote'
import { getVoteItemTypes, VOTE_ITEM_TYPE_TEXT } from './voteItemTypes'

// The attempts wait about 30 s in all: a vote function has 60 s
export const TRANSACTION_OPTIONS = { maxAttempts: 8 }

/** What the event of a vote tells about it. */
export interface VoteChange {
    writtenAt?: Timestamp
    /** The organizers show the comment: its up-votes left the results with it. */
    isShownAgain?: boolean
}

/**
 * Applies a text vote to the comments of a talk, first moving them to the
 * document the `privateComments` setting of the event asks for when they are
 * not in it yet. Without a vote, only moves them.
 *
 * Reading the event and the comment in the transaction locks them: neither the
 * setting nor the comment can change before the write, so a switch always sees
 * the comment, and one just deleted or hidden does not come back. The talk
 * documents are only locked for a move, to keep votes on a busy talk cheap.
 *
 * A comment shown again gets the count of its stored up-votes. Dating the count
 * in the comment puts the other changes of this comment before or after it.
 */
export const writeTalkComments = (
    firestoreDb: FirebaseFirestore.Firestore,
    projectId: string,
    talkId: string,
    vote?: Vote,
    { writtenAt, isShownAgain }: VoteChange = {}
): Promise<void> => {
    const projectRef = firestoreDb.collection('projects').doc(projectId)
    const publicRef = projectRef.collection(PUBLIC_VOTES_COLLECTION).doc(talkId)
    const privateRef = projectRef
        .collection(PRIVATE_VOTES_COLLECTION)
        .doc(talkId)
    const commentId = vote?.getCommentId()
    const commentRefs = commentId
        ? [projectRef.collection('userVotes').doc(commentId)]
        : []

    return firestoreDb.runTransaction(async (transaction) => {
        const [project, comment] = await transaction.getAll(
            projectRef,
            ...commentRefs
        )
        if (!project.exists) {
            return
        }
        const commentData = comment?.exists
            ? normalizeVoteTimestamps(comment)
            : undefined
        const latestVote = vote && getLatestTextVote(vote, commentData)
        const upVoteCount =
            isShownAgain && latestVote?.isActive()
                ? await countUpVotes(transaction, projectRef, latestVote)
                : undefined
        const projectData = project.data()
        const privateComments = projectData?.privateComments
        const isPrivate = Boolean(privateComments)
        const [target, source] = isPrivate
            ? [privateRef, publicRef]
            : [publicRef, privateRef]

        // The comments of a talk are never in both documents: without the
        // setting, one comment in the target saves votes the read of the source
        const isNeverSwitched = privateComments === undefined
        let targetVotes: AggregatedVote | undefined =
            vote && isNeverSwitched ? (await target.get()).data() : undefined
        const isTargetUpToDate = hasComments(targetVotes)

        // The source first: once it has no comments, they are all in the target
        const sourceVotes = isTargetUpToDate
            ? undefined
            : (await source.get()).data()
        if (getTextVoteItemIds(sourceVotes).length > 0) {
            const [targetDoc, sourceDoc] = await transaction.getAll(
                target,
                source
            )
            const comments = getComments(sourceDoc.data())
            targetVotes = mergeComments(targetDoc.data(), comments)
            if (hasComments(comments)) {
                transaction.set(target, comments, { merge: true })
            }
            const movedItemIds = getTextVoteItemIds(sourceDoc.data())
            if (!isPrivate) {
                transaction.delete(source)
            } else if (movedItemIds.length > 0) {
                transaction.set(
                    source,
                    Object.fromEntries(
                        movedItemIds.map((id) => [id, FieldValue.delete()])
                    ),
                    { merge: true }
                )
            }
        } else if (vote && !isTargetUpToDate) {
            targetVotes = (await target.get()).data()
        }

        const change =
            vote &&
            isCommentChange(
                vote,
                getVoteItemTypes(projectData),
                targetVotes,
                !!commentData?.hiddenAt
            ) &&
            !isUpVoteCounted(vote, commentData, writtenAt) &&
            latestVote?.getVoteItemIncrementAggregation(
                targetVotes,
                upVoteCount?.plus
            )
        if (change && Object.keys(change).length > 0) {
            transaction.set(target, change, { merge: true })
            if (comment && upVoteCount) {
                transaction.update(comment.ref, {
                    plusCountedAt: upVoteCount.plusCountedAt,
                })
            }
        }
    }, TRANSACTION_OPTIONS)
}

/**
 * Whether a text vote is about a text item of the event, or else a comment
 * already in the results: one of an item deleted since can still be hidden. A
 * move leaves the hidden ones out of the results, they can still be shown.
 */
const isCommentChange = (
    vote: Vote,
    voteItemTypes: Map<string, string>,
    votes: AggregatedVote | undefined,
    isModerated: boolean
): boolean => {
    const { voteItemId } = vote.voteData
    const type = voteItemTypes.get(voteItemId)
    if (type === VOTE_ITEM_TYPE_TEXT || (type === undefined && isModerated)) {
        return true
    }
    const comments = getAggregatedTextVotes(votes, voteItemId) ?? {}
    return Object.hasOwn(comments, vote.getCommentId() ?? '')
}
