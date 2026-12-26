import * as admin from 'firebase-admin'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import {
    type CommentReport,
    confirmReport,
    releaseReport,
    reserveReport,
} from '../commentReports/commentReportStore'
import { generateCommentReportEmail } from '../commentReports/generateCommentReportEmail'
import { getReportedComment } from '../commentReports/getReportedComment'
import { getReportedTalk } from '../commentReports/getReportedTalk'
import { getReportRecipients } from '../commentReports/getReportRecipients'
import send, { type EmailData } from '../email/send'
import { assertUserAuthenticated } from '../helpers/assertUserAuthenticated'
import { getAppEnv, getMailgunEnv } from '../helpers/env'
import { getProject } from '../helpers/getProject'
import type { MailgunEnv } from '../types/MailgunEnv'

export interface ReportCommentResult {
    status: 'sent' | 'alreadyReported' | 'quotaReached'
}

/**
 * Emails a comment to the members of its event. Anyone with an anonymous
 * account can call it: it takes ids only, and limits the emails.
 */
export const reportComment = onCall(
    // The file of an organizer can be large once parsed
    { memory: '512MiB', concurrency: 10 },
    async (request): Promise<ReportCommentResult> => {
        const reporterId = assertUserAuthenticated(request)
        const project = await getProject(request.data?.projectId)
        const comment = await getReportedComment(
            project,
            request.data?.talkId,
            request.data?.voteId
        )
        if (comment.authorId === reporterId) {
            throw new HttpsError(
                'permission-denied',
                'You cannot report your own comment.'
            )
        }

        const { mailgunEnv, appUrl } = getEmailEnv()
        const recipients = await getReportRecipients(admin.auth(), project)
        if (recipients.length === 0) {
            console.warn('> reportComment nobody to notify', project.id)
            throw new HttpsError(
                'failed-precondition',
                'No organizer can be reached by email.'
            )
        }

        const report: CommentReport = {
            projectId: project.id,
            voteId: comment.voteId,
            text: comment.text,
            reporterId,
            memberIds: recipients.map(({ uid }) => uid),
            reportedAt: Date.now(),
        }
        const { decision, memberIds } = await reserveReport(report)
        switch (decision) {
            case 'alreadyReported':
            case 'quotaReached':
                return { status: decision }
            case 'membersAlreadyNotified':
                return { status: 'sent' }
            case 'limitReached':
                console.warn('> reportComment limit reached', project.id)
                throw new HttpsError(
                    'resource-exhausted',
                    'Too many reports, try again later.'
                )
            case 'notify': {
                const addresses = recipients
                    .filter(({ uid }) => memberIds.includes(uid))
                    .map(({ email }) => email)
                // Not before the limits: it may call a server of the organizer
                const sentCount = await getReportedTalk(project, comment.talkId)
                    .then((talk) =>
                        sendToEach(
                            mailgunEnv,
                            generateCommentReportEmail(
                                project,
                                comment,
                                talk,
                                appUrl
                            ),
                            addresses
                        )
                    )
                    .catch((error) => {
                        console.error('> reportComment email not made', error)
                        return 0
                    })
                if (sentCount === 0) {
                    await releaseReport({ ...report, memberIds })
                    throw new HttpsError(
                        'unavailable',
                        'The report could not be sent.'
                    )
                }
                // The emails are out: only the record of it is missing
                await confirmReport(report).catch((error) => {
                    console.error('> reportComment not confirmed', error)
                })
                return { status: 'sent' }
            }
        }
    }
)

/** The emails are optional: an instance may have no Mailgun account. */
const getEmailEnv = () => {
    try {
        return { mailgunEnv: getMailgunEnv(), appUrl: getAppEnv().url }
    } catch (error) {
        console.error('> reportComment emails are not configured', error)
        throw new HttpsError(
            'failed-precondition',
            'The emails are not configured.'
        )
    }
}

/**
 * One email per address: the members don't see each other's, and an invalid
 * one does not stop the others. Returns how many Mailgun accepted.
 */
const sendToEach = async (
    mailgunEnv: MailgunEnv,
    message: Omit<EmailData, 'to'>,
    addresses: string[]
): Promise<number> => {
    const results = await Promise.allSettled(
        addresses.map(async (address) => {
            const response = await send(mailgunEnv, {
                ...message,
                to: [address],
            })
            if (!response.ok) {
                throw new Error(`Mailgun answered ${response.status}`)
            }
        })
    )
    const errors = results.flatMap((result) =>
        result.status === 'rejected' ? [String(result.reason)] : []
    )
    // Never the addresses
    console.info('> reportComment', { recipients: addresses.length, errors })
    return addresses.length - errors.length
}
