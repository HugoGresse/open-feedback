import type { Timestamp } from 'firebase/firestore'
import { VOTE_STATUS_ACTIVE } from '../../../core/contants'
import type { VoteStatus } from '../../../core/models'

/** What a stored comment says of its moderation. */
export interface CommentModeration {
    status?: VoteStatus
    hiddenAt?: Timestamp | null
    unhiddenAt?: Timestamp | null
}

/**
 * Whether the voters see this stored comment. The page of its author, opened
 * before it was hidden, can still store it as active: the last decision of the
 * organizers wins, as in Vote.getStatus() of the functions.
 */
export const isCommentShown = ({
    status,
    hiddenAt,
    unhiddenAt,
}: CommentModeration): boolean =>
    status === VOTE_STATUS_ACTIVE &&
    (!hiddenAt ||
        (!!unhiddenAt && unhiddenAt.toMillis() >= hiddenAt.toMillis()))
