import * as admin from 'firebase-admin'
import { serverTimestamp } from '../helpers/firebaseInit'
import {
    decideReport,
    keepRecent,
    type NotificationTimes,
    type ReportDecision,
    removeOne,
} from './reportLimits'

export interface CommentReport {
    projectId: string
    voteId: string
    reporterId: string
    /** ms */
    reportedAt: number
}

// No security rule matches these collections, so no client can read or write
// them. They are under the event, whose deletion is recursive.
const getReportRefs = ({ projectId, voteId, reporterId }: CommentReport) => {
    const event = admin.firestore().collection('projects').doc(projectId)
    const comment = event.collection('commentReports').doc(voteId)
    return {
        comment,
        reporter: comment.collection('reporters').doc(reporterId),
        eventLimit: event.collection('commentReportLimits').doc('event'),
    }
}

const getTimes = (
    snapshot: FirebaseFirestore.DocumentSnapshot
): NotificationTimes | undefined => snapshot.data()?.notifiedAt

/**
 * Records the report and takes its share of the email limits, before any email
 * is sent: parallel calls are serialized by the transaction.
 */
export const reserveReport = (report: CommentReport): Promise<ReportDecision> =>
    admin.firestore().runTransaction(async (transaction) => {
        const refs = getReportRefs(report)
        const now = report.reportedAt
        const [reporter, comment, eventLimit] = await transaction.getAll(
            refs.reporter,
            refs.comment,
            refs.eventLimit
        )
        const commentTimes = keepRecent(getTimes(comment), now)
        const eventTimes = keepRecent(getTimes(eventLimit), now)
        const decision = decideReport({
            alreadyReported: reporter.exists,
            commentTimes,
            eventTimes,
        })

        if (decision === 'notify' || decision === 'membersAlreadyNotified') {
            transaction.create(refs.reporter, { reportedAt: serverTimestamp() })
        }
        if (decision === 'notify') {
            transaction.set(refs.comment, {
                notifiedAt: [...commentTimes, now],
            })
            transaction.set(refs.eventLimit, {
                notifiedAt: [...eventTimes, now],
            })
        }
        return decision
    })

/** Undoes a `notify` reservation when no email went out, to allow a retry. */
export const releaseReport = (report: CommentReport): Promise<void> =>
    admin.firestore().runTransaction(async (transaction) => {
        const refs = getReportRefs(report)
        const [comment, eventLimit] = await transaction.getAll(
            refs.comment,
            refs.eventLimit
        )
        transaction.delete(refs.reporter)
        transaction.set(refs.comment, {
            notifiedAt: removeOne(getTimes(comment), report.reportedAt),
        })
        transaction.set(refs.eventLimit, {
            notifiedAt: removeOne(getTimes(eventLimit), report.reportedAt),
        })
    })
