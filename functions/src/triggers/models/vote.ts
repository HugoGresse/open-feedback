import { isDeepStrictEqual } from 'node:util'
import { Timestamp } from 'firebase-admin/firestore'
import { firestoreIncrement } from '../../helpers/firebaseInit'
import { isScaleValue, type ScaleValue } from '../../helpers/scaleVotes'
import { type AggregatedVote, getAggregatedTextVotes } from './AggregatedVote'
import type { VoteItemAggregationChange } from './VoteItemAggregationChange'

export const VOTE_STATUS_ACTIVE = 'active'
export const VOTE_STATUS_DELETED = 'deleted'
export const VOTE_STATUS_HIDDEN = 'hidden'

export type VoteStatus =
    | typeof VOTE_STATUS_ACTIVE
    | typeof VOTE_STATUS_DELETED
    | typeof VOTE_STATUS_HIDDEN
export const VOTE_TYPE_TEXT_PLUS = 'textPlus'

export interface VoteData {
    projectId: string
    talkId: string
    voteItemId: string
    createdAt: object
    updatedAt: object
    userId: string
    text?: string
    value?: ScaleValue // only for a vote on a scale
    plus?: number
    voteId?: string // only for textPlus vote
    voteType?: typeof VOTE_TYPE_TEXT_PLUS | undefined
    status: VoteStatus
    // Written by the moderation only, the rules refuse them to the voters
    hiddenAt?: unknown
    unhiddenAt?: unknown
    // Written with the count of the up-votes of a comment, see countUpVotes
    plusCountedAt?: Timestamp
}

export class Vote {
    constructor(
        public id: string,
        public voteData: VoteData
    ) {}

    public isValid(): boolean {
        // noinspection RedundantIfStatementJS
        if (
            !isIdValid(this.voteData.projectId) ||
            !isIdValid(this.voteData.talkId) ||
            !isIdValid(this.voteData.voteItemId) ||
            !isIdValid(this.voteData.userId) ||
            !this.id
        ) {
            return false
        }
        return true
    }

    public isTextVoteItem(): boolean {
        return !!this.voteData.text || this.isTextPlusVote()
    }

    public isTextPlusVote(): boolean {
        // vote on a text vote item
        return this.voteData.voteType === VOTE_TYPE_TEXT_PLUS
    }

    public isComment(): boolean {
        return this.isTextVoteItem() && !this.isTextPlusVote()
    }

    /** Whether the vote is part of the results. */
    public isActive(): boolean {
        return this.getStatus() === VOTE_STATUS_ACTIVE
    }

    /**
     * The stored status, except for a comment the organizers hid or showed:
     * their last decision wins, as the page of its author, opened before, can
     * still send the previous one. Only a deletion is left to the author.
     */
    public getStatus(): VoteStatus {
        const { status, hiddenAt, unhiddenAt } = this.voteData
        if (
            !this.isComment() ||
            status === VOTE_STATUS_DELETED ||
            // Null until the server dates it, see normalizeVoteTimestamps
            !(hiddenAt instanceof Timestamp)
        ) {
            return status
        }
        const isShownSince =
            unhiddenAt === null ||
            (unhiddenAt instanceof Timestamp &&
                unhiddenAt.toMillis() >= hiddenAt.toMillis())
        return isShownSince ? VOTE_STATUS_ACTIVE : VOTE_STATUS_HIDDEN
    }

    /** Whether the organizers showed this comment since its state `before`. */
    public isShownAgain(before: Vote): boolean {
        const { unhiddenAt } = this.voteData
        return (
            this.isComment() &&
            unhiddenAt !== undefined &&
            !isDeepStrictEqual(unhiddenAt, before.voteData.unhiddenAt)
        )
    }

    /** The id of the text vote written, or up-voted, by this text vote. */
    public getCommentId(): string | undefined {
        return this.isTextPlusVote() ? this.voteData.voteId : this.id
    }

    public getIncrementValue(): number {
        return this.isActive() ? 1 : -1
    }

    public getVoteItemIncrementAggregation(
        aggregatedVote?: AggregatedVote,
        plus?: number
    ): VoteItemAggregationChange {
        if (this.isTextVoteItem()) {
            return this.getTextVoteItemAggregation(aggregatedVote, plus)
        }
        return this.getBooleanVoteItemAggregation()
    }

    /** Nothing without a valid value: an old page shows a scale as a boolean. */
    public getScaleAggregation(): VoteItemAggregationChange {
        const { voteItemId, value } = this.voteData
        return isScaleValue(value)
            ? {
                  [voteItemId]: {
                      [value]: firestoreIncrement(this.getIncrementValue()),
                  },
              }
            : {}
    }

    private getTextVoteItemAggregation(
        aggregatedVote?: AggregatedVote,
        plus?: number
    ): VoteItemAggregationChange {
        if (this.isTextPlusVote()) {
            if (
                !this.voteData.voteId ||
                this.isTextVoteDeleted(this.voteData.voteId, aggregatedVote)
            ) {
                return {}
            }
            return {
                [this.voteData.voteItemId]: {
                    [this.voteData.voteId]: {
                        plus: firestoreIncrement(this.getIncrementValue()),
                    },
                },
            }
        }

        // The merge write only changes this text vote, so the other text
        // votes keep their concurrent increments, and so does the up-vote
        // count, unless `plus` replaces it.
        if (!this.isActive()) {
            return {
                [this.voteData.voteItemId]: {
                    [this.id]: {},
                },
            }
        }
        const voteText = {
            text: this.voteData.text,
            createdAt: this.voteData.createdAt,
            updatedAt: this.voteData.updatedAt,
            userId: this.voteData.userId,
        }
        // An edit keeps the current up-votes, a new (or re-written after its
        // deletion) text vote starts with its author's vote. One shown again
        // comes with the count of its up-votes.
        const current = getAggregatedTextVotes(
            aggregatedVote,
            this.voteData.voteItemId
        )?.[this.id]
        const hasPlus = !!current?.text && current.plus !== undefined
        const newPlus = plus ?? (hasPlus ? undefined : 1)
        return {
            [this.voteData.voteItemId]: {
                [this.id]: {
                    ...voteText,
                    ...(newPlus !== undefined && { plus: newPlus }),
                },
            },
        }
    }

    private getBooleanVoteItemAggregation(): VoteItemAggregationChange {
        return {
            [this.voteData.voteItemId]: firestoreIncrement(
                this.getIncrementValue()
            ),
        }
    }

    private isTextVoteDeleted(
        voteId: string,
        aggregatedVote?: AggregatedVote
    ): boolean {
        // When deleting a text vote, the vote will be an empty object {}, and if the user did not have the latest version, he will upvote a textVote which does not exist, just an empty object.
        const textVote = getAggregatedTextVotes(
            aggregatedVote,
            this.voteData.voteItemId
        )?.[voteId]
        return !textVote?.text
    }
}

/**
 * Whether two states of a vote are of the same kind, about the same talk, item
 * and text vote, or step of a scale.
 */
export const hasSameTarget = (a: VoteData, b: VoteData): boolean =>
    a.talkId === b.talkId &&
    a.voteItemId === b.voteItemId &&
    a.voteId === b.voteId &&
    a.voteType === b.voteType &&
    a.value === b.value &&
    !!a.text === !!b.text

/**
 * The change a text vote makes now, from the current state of the comment it
 * writes or up-votes: events can be handled late, and a comment deleted or
 * hidden since then must not come back. Nothing for a comment that is gone.
 */
export const getLatestTextVote = (
    vote: Vote,
    comment: VoteData | undefined
): Vote | undefined => {
    if (!comment) {
        return undefined
    }
    const isActive = new Vote(vote.id, comment).isActive()
    if (vote.isTextPlusVote()) {
        // The results may still show a comment stored as active, though hidden
        const isShown = isActive || comment.status === VOTE_STATUS_ACTIVE
        return isShown && comment.text ? vote : undefined
    }
    return new Vote(
        vote.id,
        isActive && comment.text && hasSameTarget(comment, vote.voteData)
            ? comment
            : { ...vote.voteData, status: VOTE_STATUS_DELETED }
    )
}

// Gen2 (Eventarc) triggers can fire before a serverTimestamp() sentinel
// resolves, leaving createdAt/updatedAt null in the snapshot. The Gen1 API
// hid that intermediate write. Fall back to the snapshot's server-assigned
// createTime/updateTime so the aggregated sessionVotes doc never stores a
// null timestamp (which crashes the Feedback app's .toDate() calls).
export const normalizeVoteTimestamps = (
    snapshot: FirebaseFirestore.DocumentSnapshot
): VoteData => {
    const data = snapshot.data() as VoteData
    return {
        ...data,
        createdAt: data.createdAt ?? snapshot.createTime ?? snapshot.updateTime,
        updatedAt: data.updatedAt ?? snapshot.updateTime ?? snapshot.createTime,
    }
}

const isIdValid = (id: string | null): boolean => {
    return !!(id && id.length > 0)
}
