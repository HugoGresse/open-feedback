import * as admin from 'firebase-admin'
import { HttpsError } from 'firebase-functions/v2/https'
import {
    type AggregatedVote,
    getAggregatedTextVotes,
} from '../triggers/models/AggregatedVote'
import type { Project } from '../types/Project'

const PROJECT_TYPE_OPENFEEDBACK = 'openfeedbackv1'
const VOTE_ITEM_TYPE_TEXT = 'text'

type ReportedProject = Project & {
    setupType?: string
    voteItems?: { id: string; type: string }[]
}

export interface ReportedComment {
    voteId: string
    text: string
    authorId?: string
    talkId: string
    talkTitle: string
    talkStartTime?: string
}

// doc() accepts a path: "X/private/Y" would read another doc.
const isDocumentId = (id: unknown): id is string =>
    typeof id === 'string' && id !== '' && !id.includes('/')

const findComment = (
    project: ReportedProject,
    talkVotes: AggregatedVote | undefined,
    voteId: string
) =>
    (project.voteItems ?? [])
        .filter(({ type }) => type === VOTE_ITEM_TYPE_TEXT)
        .map(({ id }) => getAggregatedTextVotes(talkVotes, id)?.[voteId])
        // An empty object once deleted or hidden
        .find((comment) => comment?.text)

/**
 * Reads the comment where the voters do, in the votes aggregated by talk. Its
 * author can edit the original vote in ways that are not aggregated, which
 * would hide a public comment from the reports or change the reported text.
 */
export const getReportedComment = async (
    project: ReportedProject,
    talkId: unknown,
    voteId: unknown
): Promise<ReportedComment> => {
    if (!isDocumentId(talkId) || !isDocumentId(voteId)) {
        throw new HttpsError('invalid-argument', 'Invalid talkId or voteId.')
    }
    const event = admin.firestore().collection('projects').doc(project.id)
    const [talkVotes, talk] = await admin
        .firestore()
        .getAll(
            event.collection('sessionVotes').doc(talkId),
            event.collection('talks').doc(talkId)
        )
    const comment = findComment(project, talkVotes.data(), voteId)
    // The talks of the other setup types are on the organizer's own source
    const isTalkMissing =
        !talk.exists && project.setupType === PROJECT_TYPE_OPENFEEDBACK
    if (!comment || isTalkMissing) {
        throw new HttpsError('not-found', 'Comment has not been found.')
    }

    const { title, startTime } = talk.data() ?? {}
    return {
        voteId,
        text: String(comment.text),
        authorId: comment.userId,
        talkId,
        talkTitle: typeof title === 'string' && title ? title : talkId,
        talkStartTime: typeof startTime === 'string' ? startTime : undefined,
    }
}
