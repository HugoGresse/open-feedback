import { firestoreIncrement } from '../../helpers/firebaseInit'
import { type AggregatedVote, getAggregatedTextVotes } from './AggregatedVote'
import type { VoteItemAggregationChange } from './VoteItemAggregationChange'

export const VOTE_STATUS_ACTIVE = 'active'
export const VOTE_STATUS_DELETED = 'deleted'

export type VoteStatus = typeof VOTE_STATUS_ACTIVE | typeof VOTE_STATUS_DELETED
export const VOTE_TYPE_TEXT_PLUS = 'textPlus'

export interface VoteData {
    projectId: string
    talkId: string
    voteItemId: string
    createdAt: object
    updatedAt: object
    userId: string
    text?: string
    plus?: number
    voteId?: string // only for textPlus vote
    voteType?: typeof VOTE_TYPE_TEXT_PLUS | undefined
    status: VoteStatus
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

    public isActive(): boolean {
        return this.voteData.status === VOTE_STATUS_ACTIVE
    }

    /** The id of the text vote written, or up-voted, by this text vote. */
    public getCommentId(): string | undefined {
        return this.isTextPlusVote() ? this.voteData.voteId : this.id
    }

    public getIncrementValue(): number {
        switch (this.voteData.status) {
            case VOTE_STATUS_ACTIVE:
                return 1
            case VOTE_STATUS_DELETED:
                return -1
            default:
                return 0
        }
    }

    public getVoteItemIncrementAggregation(
        aggregatedVote?: AggregatedVote
    ): VoteItemAggregationChange {
        if (this.isTextVoteItem()) {
            return this.getTextVoteItemAggregation(aggregatedVote)
        }
        return this.getBooleanVoteItemAggregation()
    }

    private getTextVoteItemAggregation(
        aggregatedVote?: AggregatedVote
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
        // votes and the up-vote count keep their concurrent increments.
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
        // deletion) text vote starts with its author's vote
        const current = getAggregatedTextVotes(
            aggregatedVote,
            this.voteData.voteItemId
        )?.[this.id]
        const hasPlus = !!current?.text && current.plus !== undefined
        return {
            [this.voteData.voteItemId]: {
                [this.id]: hasPlus ? voteText : { ...voteText, plus: 1 },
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

/** Whether two states of a vote are about the same talk, item and text vote. */
export const hasSameTarget = (a: VoteData, b: VoteData): boolean =>
    a.talkId === b.talkId &&
    a.voteItemId === b.voteItemId &&
    a.voteId === b.voteId &&
    a.voteType === b.voteType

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
    const isActive = comment.status === VOTE_STATUS_ACTIVE && !!comment.text
    if (vote.isTextPlusVote()) {
        return isActive ? vote : undefined
    }
    return new Vote(
        vote.id,
        isActive && hasSameTarget(comment, vote.voteData)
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
