import * as admin from 'firebase-admin'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import {
    type CommentReport,
    releaseReport,
    reserveReport,
} from '../commentReports/commentReportStore'
import { generateCommentReportEmail } from '../commentReports/generateCommentReportEmail'
import {
    getReportedComment,
    type ReportedComment,
} from '../commentReports/getReportedComment'
import { getReportRecipients } from '../commentReports/getReportRecipients'
import send from '../email/send'
import { assertUserAuthenticated } from '../helpers/assertUserAuthenticated'
import { getAppEnv, getMailgunEnv } from '../helpers/env'
import { getProject } from '../helpers/getProject'
import type { Project } from '../types/Project'

export interface ReportCommentResult {
    status: 'sent' | 'alreadyReported'
}

/**
 * Emails a comment to the members of its event. Anyone with an anonymous
 * account can call it: it takes ids only, and limits the emails.
 */
export const reportComment = onCall(
    async (request): Promise<ReportCommentResult> => {
        const reporterId = assertUserAuthenticated(request)
        const project = await getProject(request.data?.projectId)
        const comment = await getReportedComment(project, request.data?.voteId)
        if (comment.authorId === reporterId) {
            throw new HttpsError(
                'failed-precondition',
                'You cannot report your own comment.'
            )
        }

        const report: CommentReport = {
            projectId: project.id,
            voteId: comment.voteId,
            reporterId,
            reportedAt: Date.now(),
        }
        switch (await reserveReport(report)) {
            case 'alreadyReported':
                return { status: 'alreadyReported' }
            case 'membersAlreadyNotified':
                return { status: 'sent' }
            case 'eventLimitReached':
                throw new HttpsError(
                    'resource-exhausted',
                    'Too many reports on this event, try again later.'
                )
            case 'notify':
                await notifyMembersOrRelease(project, comment, report)
                return { status: 'sent' }
        }
    }
)

const notifyMembersOrRelease = async (
    project: Project,
    comment: ReportedComment,
    report: CommentReport
) => {
    const sentCount = await notifyMembers(project, comment).catch(
        (error: unknown) => {
            console.error('> reportComment failed', error)
            return 0
        }
    )
    if (sentCount === 0) {
        await releaseReport(report)
        throw new HttpsError('unavailable', 'The report could not be sent.')
    }
}

/** Returns how many emails were accepted, one per member. */
const notifyMembers = async (
    project: Project,
    comment: ReportedComment
): Promise<number> => {
    const mailgunEnv = getMailgunEnv()
    const email = generateCommentReportEmail(project, comment, getAppEnv().url)
    const recipients = await getReportRecipients(admin.auth(), project)

    const results = await Promise.allSettled(
        recipients.map(async (address) => {
            const response = await send(mailgunEnv, { ...email, to: [address] })
            if (!response.ok) {
                throw new Error(`Mailgun answered ${response.status}`)
            }
        })
    )
    const errors = results.flatMap((result) =>
        result.status === 'rejected' ? [String(result.reason)] : []
    )
    const sentCount = recipients.length - errors.length
    // Counts only: never the addresses
    console.info('> reportComment', {
        projectId: project.id,
        voteId: comment.voteId,
        recipients: recipients.length,
        sent: sentCount,
        errors,
    })
    return sentCount
}
