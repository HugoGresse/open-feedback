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
 * Whether the voters surely see this stored comment. The page of its author,
 * opened before it was hidden, can still store it as active: it is not shown
 * then, see Vote.getStatus() of the functions, which puts the status back.
 */
export const isCommentShown = ({
    status,
    hiddenAt,
    unhiddenAt,
}: CommentModeration): boolean =>
    status === VOTE_STATUS_ACTIVE &&
    (!hiddenAt ||
        (!!unhiddenAt && unhiddenAt.toMillis() >= hiddenAt.toMillis()))
