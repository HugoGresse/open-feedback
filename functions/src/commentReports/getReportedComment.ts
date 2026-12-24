import * as admin from 'firebase-admin'
import { HttpsError } from 'firebase-functions/v2/https'
import type { Project } from '../types/Project'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_TYPE_TEXT_PLUS,
    type VoteData,
} from '../triggers/models/vote'

const PROJECT_TYPE_OPENFEEDBACK = 'openfeedbackv1'

export interface ReportedComment {
    voteId: string
    text: string
    authorId: string
    talkId: string
    talkTitle: string
    talkStartTime?: string
}

// doc() accepts a path: "X/private/Y" would read another doc.
const isDocumentId = (id: unknown): id is string =>
    typeof id === 'string' && id !== '' && !id.includes('/')

const commentNotFound = () =>
    new HttpsError('not-found', 'Comment has not been found.')

const isPublicComment = (
    vote: Partial<VoteData> | undefined,
    projectId: string
): vote is VoteData & { text: string } =>
    vote?.projectId === projectId &&
    vote.status === VOTE_STATUS_ACTIVE &&
    vote.voteType !== VOTE_TYPE_TEXT_PLUS &&
    typeof vote.text === 'string' &&
    vote.text.trim() !== ''

/** Throws unless the voters can see the comment: active, on a known talk. */
export const getReportedComment = async (
    project: Project & { setupType?: string },
    voteId: unknown
): Promise<ReportedComment> => {
    if (!isDocumentId(voteId)) {
        throw new HttpsError('invalid-argument', 'Invalid voteId.')
    }
    const event = admin.firestore().collection('projects').doc(project.id)
    const vote = (await event.collection('userVotes').doc(voteId).get()).data()
    if (!isPublicComment(vote, project.id)) {
        throw commentNotFound()
    }
    // Some imported talks have a number as id
    const talkId = String(vote.talkId)
    if (!isDocumentId(talkId)) {
        throw commentNotFound()
    }

    const talk = await event.collection('talks').doc(talkId).get()
    // The talks of the other setup types are on the organizer's own source
    if (!talk.exists && project.setupType === PROJECT_TYPE_OPENFEEDBACK) {
        throw commentNotFound()
    }
    const { title, startTime } = talk.data() ?? {}
    return {
        voteId,
        text: vote.text,
        authorId: vote.userId,
        talkId,
        talkTitle: typeof title === 'string' && title ? title : talkId,
        talkStartTime: typeof startTime === 'string' ? startTime : undefined,
    }
}
