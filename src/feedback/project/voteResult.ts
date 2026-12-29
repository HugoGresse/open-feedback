import type { Timestamp } from 'firebase/firestore'
import { isScaleCounts } from '../../../functions/src/helpers/scaleVotes'
import type {
    AggregatedTextVotes,
    AggregatedVoteItemValue,
    TalkVotes,
} from '../../core/models'
import type { IncrementVoteLocallyPayload } from './projectActionTypes'

/** A change to the results of a talk, shown before Firestore saves it. */
export interface LocalVoteChange extends IncrementVoteLocallyPayload {
    shownAt: Timestamp
}

/** The text votes of a vote item, `{}` when it holds none (or a counter). */
const asTextVotes = (value: TalkVotes[string]): AggregatedTextVotes =>
    typeof value === 'object' && value !== null && !isScaleCounts(value)
        ? value
        : {}

const changeTextVotes = (
    textVotes: AggregatedTextVotes,
    { vote, amount, shownAt }: LocalVoteChange
): AggregatedTextVotes => {
    const { [vote.id]: textVote, ...otherTextVotes } = textVotes
    if (vote.plus) {
        // An up-vote, or its removal
        return textVote
            ? {
                  ...textVotes,
                  [vote.id]: {
                      ...textVote,
                      plus: (textVote.plus || 1) + amount,
                      updatedAt: shownAt,
                  },
              }
            : textVotes
    }
    if (amount === -1) {
        return otherTextVotes
    }
    // An edit keeps the up-votes and date of the text vote, like the
    // aggregation trigger does
    return {
        ...textVotes,
        [vote.id]: {
            ...vote,
            plus: textVote?.plus ?? 1,
            text: vote.text,
            updatedAt: shownAt,
            createdAt: textVote?.createdAt ?? shownAt,
        },
    }
}

/**
 * The results of a talk with a change of the user.
 * @param results undefined when the talk has no votes loaded yet
 * @param change
 */
export const changeVoteResult = (
    results: TalkVotes | undefined,
    change: LocalVoteChange
): TalkVotes => {
    const { vote, amount } = change
    const value = results?.[vote.voteItemId]

    let newValue: AggregatedVoteItemValue
    if (vote.value !== undefined) {
        const counts = isScaleCounts(value) ? value : {}
        newValue = {
            ...counts,
            [vote.value]: (counts[vote.value] ?? 0) + amount,
        }
    } else if (vote.text) {
        newValue = changeTextVotes(asTextVotes(value), change)
    } else {
        newValue = (typeof value === 'number' ? value : 0) + amount
    }
    return { ...results, [vote.voteItemId]: newValue }
}
