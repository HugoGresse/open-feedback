import type { Talk } from '../../../core/models'
import type { ModerationTextVotes } from './moderationActionTypes'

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
        (talk) => textVotes[talk.id]?.length > 0
    )
}
