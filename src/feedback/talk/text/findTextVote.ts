import { VOTE_TYPE_TEXT_PLUS } from '../../../core/contants'
import type { Vote } from '../../../core/models'

export type TextVote = Vote & { text: string }

/**
 * Find the user's own comment among their votes on a text vote item.
 * @param votes the user votes on the vote item, up-votes included
 * @param shownVoteId the comment to prefer when the user has several. It is
 * missing from the votes when it failed to save.
 */
export const findTextVote = (
    votes: Vote[] | undefined,
    shownVoteId?: string
): TextVote | undefined => {
    const textVotes = votes?.filter(
        (vote): vote is TextVote =>
            !!vote.text && vote.voteType !== VOTE_TYPE_TEXT_PLUS
    )
    return textVotes?.find(({ id }) => id === shownVoteId) ?? textVotes?.[0]
}
