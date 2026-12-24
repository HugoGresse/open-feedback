import type { Talk } from '../../../core/models'
import type { ModerationTextVotes } from './moderationActionTypes'

/** A talk whose comments were all deleted by their voters has an empty list. */
export const getCommentedTalks = (
    talks: Talk[],
    textVotes: ModerationTextVotes
): Talk[] => talks.filter((talk) => textVotes[talk.id]?.length > 0)
