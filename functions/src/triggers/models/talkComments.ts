import type { AggregatedTextVote, AggregatedVote } from './AggregatedVote'

/** World readable: the vote counts, and the comments unless they are private. */
export const PUBLIC_VOTES_COLLECTION = 'sessionVotes'
/** Only readable by the event organizers: the comments when they are private. */
export const PRIVATE_VOTES_COLLECTION = 'privateSessionVotes'

type CommentsByVoteItem = {
    [voteItemId: string]: { [voteId: string]: AggregatedTextVote }
}

const isTextVotes = (
    value: AggregatedVote[string] | null
): value is CommentsByVoteItem[string] =>
    typeof value === 'object' && value !== null

/** The ids of the vote items holding text votes, even only deleted ones. */
export const getTextVoteItemIds = (
    aggregatedVote: AggregatedVote | undefined
): string[] =>
    Object.entries(aggregatedVote ?? {}).flatMap(([voteItemId, value]) =>
        isTextVotes(value) ? [voteItemId] : []
    )

/** The comments of a talk: no vote counts, no deleted or hidden comments. */
export const getComments = (
    aggregatedVote: AggregatedVote | undefined
): CommentsByVoteItem =>
    Object.fromEntries(
        getTextVoteItemIds(aggregatedVote).flatMap((voteItemId) => {
            const comments = Object.entries(
                aggregatedVote?.[voteItemId] as CommentsByVoteItem[string]
            ).filter(([, comment]) => !!comment?.text)
            return comments.length > 0
                ? [[voteItemId, Object.fromEntries(comments)]]
                : []
        })
    )

export const hasComments = (
    aggregatedVote: AggregatedVote | undefined
): boolean => Object.keys(getComments(aggregatedVote)).length > 0

export const mergeComments = (
    aggregatedVote: AggregatedVote | undefined,
    comments: CommentsByVoteItem
): AggregatedVote => ({
    ...aggregatedVote,
    ...Object.fromEntries(
        Object.entries(comments).map(([voteItemId, textVotes]) => {
            const current = aggregatedVote?.[voteItemId] ?? null
            return [
                voteItemId,
                isTextVotes(current) ? { ...current, ...textVotes } : textVotes,
            ]
        })
    ),
})
