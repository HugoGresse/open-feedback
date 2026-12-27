import { TalkVoteBoolean } from './boolean/TalkVoteBoolean.tsx'
import { TalkVoteScale } from './scale/TalkVoteScale.tsx'
import { TalkVoteText } from './text/TalkVoteText.tsx'
import {
    VOTE_TYPE_BOOLEAN,
    VOTE_TYPE_SCALE,
    VOTE_TYPE_SEPARATOR,
    VOTE_TYPE_TEXT,
    VOTE_TYPE_TITLE,
} from '../../core/contants'
import { TalkVoteTitle } from './nonVoteItem/TalkVoteTitle.tsx'
import { TalkVoteSeparator } from './nonVoteItem/TalkVoteSeparator.tsx'
import {
    isScaleCounts,
    type ScaleValue,
} from '../../../functions/src/helpers/scaleVotes'
import type { Vote, VoteItem } from '../../core/models'
import type { VoteResult } from './core/getVoteResultSelectorSelector'

/**
 * Called when the user votes on a vote item. `vote` is the user existing vote
 * to update or remove, `data` the text of a text vote.
 */
export type OnVoteChange = (
    voteItem: VoteItem,
    data: string | null,
    vote?: Vote | null
) => void

/** Called with the answer of the user on a scale, null when they remove it. */
export type OnScaleChange = (
    voteItem: VoteItem,
    value: ScaleValue | null
) => void

interface TalkVoteProps {
    voteItem: VoteItem
    /** The user votes on this vote item. */
    userVotes?: Vote[]
    voteResult: VoteResult
    chipColors?: string[]
    onVoteChange: OnVoteChange
    onScaleChange: OnScaleChange
}

export const TalkVote = ({
    voteItem,
    userVotes,
    voteResult,
    chipColors,
    onVoteChange,
    onScaleChange,
}: TalkVoteProps) => {
    switch (voteItem.type) {
        default:
        case VOTE_TYPE_BOOLEAN:
            return (
                <TalkVoteBoolean
                    onVoteChange={(voteItem) => {
                        onVoteChange(voteItem, null, userVotes && userVotes[0])
                    }}
                    voteItem={voteItem}
                    isSelected={!!userVotes}
                    voteResult={
                        typeof voteResult === 'number' ? voteResult : undefined
                    }
                    chipColors={chipColors}
                />
            )
        case VOTE_TYPE_TEXT:
            return (
                <TalkVoteText
                    onVoteChange={onVoteChange}
                    voteItem={voteItem}
                    currentUserVotes={userVotes}
                    voteResult={
                        Array.isArray(voteResult) ? voteResult : undefined
                    }
                    chipColors={chipColors}
                />
            )
        case VOTE_TYPE_SCALE:
            return (
                <TalkVoteScale
                    onScaleChange={onScaleChange}
                    voteItem={voteItem}
                    // Not a vote without an answer, left by an older page
                    userVote={userVotes?.find(
                        ({ value }) => value !== undefined
                    )}
                    votes={isScaleCounts(voteResult) ? voteResult : undefined}
                    chipColors={chipColors}
                />
            )
        case VOTE_TYPE_TITLE:
            return <TalkVoteTitle voteItem={voteItem} />
        case VOTE_TYPE_SEPARATOR:
            return <TalkVoteSeparator />
    }
}
