import { createHash } from 'node:crypto'
import * as admin from 'firebase-admin'
import type {
    DocumentReference,
    DocumentSnapshot,
    Transaction,
} from 'firebase-admin/firestore'
import {
    decideReport,
    keepRecent,
    MAX_NOTIFICATIONS_PER_MEMBER,
    type NotificationTimes,
    REPORT_WINDOW_MS,
    type ReportDecision,
    removeOne,
} from './reportLimits'

/**
 * Longer than a call can last. A report not confirmed by then was interrupted
 * before its emails: the user can report again.
 */
const PENDING_REPORT_MS = 2 * 60 * 1000

export interface CommentReport {
    projectId: string
    voteId: string
    text: string
    reporterId: string
    /** uids of the members to notify. */
    memberIds: string[]
    /** ms */
    reportedAt: number
}

export interface ReportReservation {
    decision: ReportDecision
    /** The members to email: the others already got too many emails. */
    memberIds: string[]
}

// An edited comment keeps its vote id, but is another comment to moderate
const getCommentKey = ({ voteId, text }: CommentReport) =>
    createHash('sha256')
        .update(JSON.stringify([voteId, text]))
        .digest('hex')

// No security rule matches these collections, so no client can read or write
// them. The ones under the event are deleted with it, the limits of the users
// stay: they hold for all the events.
const getReportRefs = (report: CommentReport) => {
    const firestore = admin.firestore()
    const event = firestore.collection('projects').doc(report.projectId)
    const comment = event
        .collection('commentReports')
        .doc(getCommentKey(report))
    const memberLimits = firestore.collection('commentReportMemberLimits')
    return {
        comment,
        reporter: comment.collection('reporters').doc(report.reporterId),
        limits: [
            comment,
            firestore
                .collection('commentReportReporterLimits')
                .doc(report.reporterId),
            event.collection('commentReportLimits').doc('event'),
            ...report.memberIds.map((uid) => memberLimits.doc(uid)),
        ],
    }
}

const getTimes = (snapshot: DocumentSnapshot): NotificationTimes | undefined =>
    snapshot.data()?.notifiedAt

const isReported = (reporter: DocumentSnapshot, now: number): boolean => {
    const { isSent, reportedAt } = reporter.data() ?? {}
    return isSent === true || reportedAt > now - PENDING_REPORT_MS
}

const readLimits = async (
    transaction: Transaction,
    limits: DocumentReference[],
    now: number
) =>
    (await transaction.getAll(...limits)).map((snapshot) => ({
        ref: snapshot.ref,
        times: keepRecent(getTimes(snapshot), now),
        /** Only for a comment: an email about it did go out. */
        isSent: snapshot.data()?.sentAt > now - REPORT_WINDOW_MS,
    }))

/**
 * Records the report and counts its notifications before any email is sent:
 * the transaction serializes the parallel calls.
 */
export const reserveReport = (
    report: CommentReport
): Promise<ReportReservation> =>
    admin.firestore().runTransaction(async (transaction) => {
        const { reportedAt } = report
        const refs = getReportRefs(report)
        const reporterSnapshot = await transaction.get(refs.reporter)
        const [comment, reporter, event, ...members] = await readLimits(
            transaction,
            refs.limits,
            reportedAt
        )
        const membersToNotify = members.filter(
            ({ times }) => times.length < MAX_NOTIFICATIONS_PER_MEMBER
        )
        const decision = decideReport({
            alreadyReported: isReported(reporterSnapshot, reportedAt),
            commentTimes: comment.times,
            isCommentSent: comment.isSent,
            reporterTimes: reporter.times,
            eventTimes: event.times,
            canNotifyMembers: membersToNotify.length > 0,
        })
        if (decision !== 'notify') {
            return { decision, memberIds: [] }
        }

        transaction.set(refs.reporter, { reportedAt, isSent: false })
        for (const limit of [comment, reporter, event, ...membersToNotify]) {
            transaction.set(
                limit.ref,
                { notifiedAt: [...limit.times, reportedAt] },
                { merge: true }
            )
        }
        return { decision, memberIds: membersToNotify.map(({ ref }) => ref.id) }
    })

/** Once an email went out. */
export const confirmReport = async (report: CommentReport): Promise<void> => {
    const { comment, reporter } = getReportRefs(report)
    await admin
        .firestore()
        .batch()
        .update(reporter, { isSent: true })
        .update(comment, { sentAt: report.reportedAt })
        .commit()
}

/** Undoes a `notify` reservation when no email went out, to allow a retry. */
export const releaseReport = (report: CommentReport): Promise<void> =>
    admin.firestore().runTransaction(async (transaction) => {
        const { reporter, limits } = getReportRefs(report)
        const snapshots = await transaction.getAll(...limits)
        transaction.delete(reporter)
        for (const snapshot of snapshots) {
            transaction.set(
                snapshot.ref,
                {
                    notifiedAt: removeOne(
                        getTimes(snapshot),
                        report.reportedAt
                    ),
                },
                { merge: true }
            )
        }
    })
