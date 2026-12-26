import type { Talk } from '../../../core/models'
import type {
    ModerationTextVote,
    ModerationTextVotes,
} from './moderationActionTypes'

/** The comments of a talk, whose id may be the name of an object property. */
export const getTalkComments = (
    textVotes: ModerationTextVotes,
    talkId: string
): ModerationTextVote[] =>
    Object.hasOwn(textVotes, talkId) ? textVotes[talkId] : []

/**
 * The talks with comments, each id once: a JSON source may hold a talk under
 * several keys. A talk whose comments were all deleted has an empty list.
 */
export const getCommentedTalks = (
    talks: Talk[],
    textVotes: ModerationTextVotes
): Talk[] => {
    const talksById = new Map(talks.map((talk) => [talk.id, talk]))
    return [...talksById.values()].filter(
        (talk) => getTalkComments(textVotes, talk.id).length > 0
    )
}
