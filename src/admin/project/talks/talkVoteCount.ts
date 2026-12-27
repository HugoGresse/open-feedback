import { isScaleCounts } from '../../../../functions/src/helpers/scaleVotes'
import { fetchTalkVotes } from '../votes/talkVotes'

// A sessionVotes document maps each vote item id to either a counter
// (boolean/chip vote items), a map of text votes keyed by vote id, or the counts
// of a scale keyed by step.
// Deleted text votes stay in the map as empty objects.
export type SessionVotes = Record<string, number | Record<string, unknown>>

export interface TalkVoteCounts {
    votes: number
    comments: number
}

const isActiveTextVote = (value: unknown): boolean =>
    !!value && typeof value === 'object' && 'text' in value

/** Without the votes on scales, which say nothing of how liked a talk is. */
export const countTalkVotesAndComments = (
    sessionVotes?: SessionVotes | null
): TalkVoteCounts => {
    const counts: TalkVoteCounts = { votes: 0, comments: 0 }
    if (!sessionVotes) {
        return counts
    }
    for (const value of Object.values(sessionVotes)) {
        if (typeof value === 'number') {
            counts.votes += Math.max(value, 0)
        } else if (value && typeof value === 'object') {
            const comments =
                Object.values(value).filter(isActiveTextVote).length
            counts.votes += comments
            counts.comments += comments
        }
    }
    return counts
}

const countScaleVotes = (sessionVotes?: SessionVotes | null): number =>
    Object.values(sessionVotes ?? {})
        .filter(isScaleCounts)
        .flatMap((counts) => Object.values(counts))
        .reduce((total, count) => total + Math.max(count, 0), 0)

/** Every vote of a talk, scales included. */
export const countTalkVotes = (sessionVotes?: SessionVotes | null): number =>
    countTalkVotesAndComments(sessionVotes).votes +
    countScaleVotes(sessionVotes)

// null means the vote count could not be read: ask rather than delete.
export const shouldConfirmTalkRemoval = (voteCount: number | null): boolean =>
    voteCount !== 0

export const getTalkVoteCount = async (
    projectId: string,
    talkId: string
): Promise<number> => countTalkVotes(await fetchTalkVotes(projectId, talkId))
