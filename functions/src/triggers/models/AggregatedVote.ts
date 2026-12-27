import { isScaleCounts, type ScaleCounts } from '../../helpers/scaleVotes'

// A text vote as stored in the aggregate. Deleting it leaves an empty object.
export type AggregatedTextVote = {
    text?: string
    createdAt?: unknown
    updatedAt?: unknown
    userId?: string
    plus?: number
}

// Keyed by vote item id: a boolean vote item holds its vote count, a scale one
// its vote count by chosen value, a text one its text votes keyed by vote id.
export type AggregatedVote = {
    [voteItemId: string]:
        | number
        | ScaleCounts
        | { [voteId: string]: AggregatedTextVote | undefined }
        | undefined
}

export const getAggregatedTextVotes = (
    aggregatedVote: AggregatedVote | undefined,
    voteItemId: string
) => {
    const voteItem = aggregatedVote?.[voteItemId]
    return isTextVotes(voteItem) ? voteItem : undefined
}

/** Whether these results are text votes, even only deleted ones. */
export const isTextVotes = (
    votes: unknown
): votes is { [voteId: string]: AggregatedTextVote } =>
    typeof votes === 'object' && votes !== null && !isScaleCounts(votes)
