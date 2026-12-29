import { isScaleCounts } from '../../../functions/src/helpers/scaleVotes'
import type {
    AggregatedTextVote,
    AggregatedTextVotes,
    TalkVotes,
    Vote,
} from '../../core/models'
import type { ProjectState } from './projectReducer'

/**
 * The part of the results a vote of the user changes: the count of a boolean
 * vote item, the counts of a scale, or one comment (with its up-votes).
 */
export type VoteResultPart = TalkVotes[string] | AggregatedTextVote

/** The results as shown at some point, to put them back. */
export interface VoteResultSnapshot {
    result: VoteResultPart
    /** The loaded results it comes from, replaced by each load. */
    loadedResults: TalkVotes | undefined
}

/** The text votes of a vote item, `{}` when it holds none (or a counter). */
export const asTextVotes = (value: TalkVotes[string]): AggregatedTextVotes =>
    typeof value === 'object' && value !== null && !isScaleCounts(value)
        ? value
        : {}

/** The comment the vote wrote or up-voted, undefined for another vote. */
const getCommentId = (vote: Vote): string | undefined =>
    vote.voteId ?? (vote.text ? vote.id : undefined)

const getVoteResult = (
    results: TalkVotes | undefined,
    vote: Vote
): VoteResultPart => {
    const value = results?.[vote.voteItemId]
    const commentId = getCommentId(vote)
    return commentId === undefined ? value : asTextVotes(value)[commentId]
}

export const snapshotVoteResult = (
    { talkVotes, loadedTalkVotes }: ProjectState,
    vote: Vote
): VoteResultSnapshot => ({
    result: getVoteResult(talkVotes?.[vote.talkId], vote),
    loadedResults: loadedTalkVotes[vote.talkId],
})

/**
 * The results of the talk with the part of the vote as in the snapshot. Results
 * loaded since never had the refused vote: they are right as loaded.
 */
export const restoreVoteResult = (
    { talkVotes, loadedTalkVotes }: ProjectState,
    vote: Vote,
    snapshot: VoteResultSnapshot
): TalkVotes => {
    const results = talkVotes?.[vote.talkId]
    const loadedResults = loadedTalkVotes[vote.talkId]
    const result =
        loadedResults === snapshot.loadedResults
            ? snapshot.result
            : getVoteResult(loadedResults, vote)

    const commentId = getCommentId(vote)
    if (commentId === undefined) {
        return { ...results, [vote.voteItemId]: result as TalkVotes[string] }
    }
    const comments = { ...asTextVotes(results?.[vote.voteItemId]) }
    if (result === undefined) {
        delete comments[commentId]
    } else {
        comments[commentId] = result as AggregatedTextVote
    }
    return { ...results, [vote.voteItemId]: comments }
}
