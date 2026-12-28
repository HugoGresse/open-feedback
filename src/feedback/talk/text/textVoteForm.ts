import type { Vote, VoteStatus } from '../../../core/models'
import type { TextVote } from './findTextVote'

export interface TextVoteFormState {
    comment: string
    status: VoteStatus | null
    /** The user votes were loaded: what is typed now is newer. */
    dataLoaded: boolean
    /** The user text vote being edited. */
    vote?: Vote | null
}

/**
 * Shows a comment of the user in the field, to edit or delete it. A comment
 * comes back when Firestore refuses its deletion: the text typed since stays,
 * as an edit of this comment.
 */
export const showTextVote = (
    form: TextVoteFormState,
    textVote: TextVote
): TextVoteFormState => ({
    dataLoaded: true,
    comment:
        form.dataLoaded && form.comment.trim() ? form.comment : textVote.text,
    status: textVote.status,
    vote: textVote,
})
