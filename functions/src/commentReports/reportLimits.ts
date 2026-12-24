/** The limits below are for this duration. */
export const REPORT_WINDOW_MS = 24 * 60 * 60 * 1000
export const MAX_NOTIFICATIONS_PER_COMMENT = 3
/** On an event, so that one account can't use the whole limit of the event. */
export const MAX_NOTIFICATIONS_PER_REPORTER = 5
export const MAX_NOTIFICATIONS_PER_EVENT = 20
/** Of all the events: anyone can create one and list any user as member. */
export const MAX_NOTIFICATIONS_PER_MEMBER = 30

/** Times (ms) of the notifications of a comment, an event, a user... */
export type NotificationTimes = number[]

export type ReportDecision =
    | 'notify'
    | 'alreadyReported'
    /** By other users, enough times for this comment. */
    | 'membersAlreadyNotified'
    | 'limitReached'

export const keepRecent = (
    times: NotificationTimes | undefined,
    now: number
): NotificationTimes =>
    (times ?? []).filter((time) => time > now - REPORT_WINDOW_MS)

export const decideReport = ({
    alreadyReported,
    commentTimes,
    isCommentSent,
    reporterTimes,
    eventTimes,
    canNotifyMembers,
}: {
    alreadyReported: boolean
    commentTimes: NotificationTimes
    /** An email about the comment did go out: the others may still fail. */
    isCommentSent: boolean
    reporterTimes: NotificationTimes
    eventTimes: NotificationTimes
    /** At least one member is under their own limit. */
    canNotifyMembers: boolean
}): ReportDecision => {
    if (alreadyReported) {
        return 'alreadyReported'
    }
    if (commentTimes.length >= MAX_NOTIFICATIONS_PER_COMMENT) {
        return isCommentSent ? 'membersAlreadyNotified' : 'limitReached'
    }
    if (
        reporterTimes.length >= MAX_NOTIFICATIONS_PER_REPORTER ||
        eventTimes.length >= MAX_NOTIFICATIONS_PER_EVENT ||
        !canNotifyMembers
    ) {
        return 'limitReached'
    }
    return 'notify'
}

/** Without one notification sent at `time`: others may share its time. */
export const removeOne = (
    times: NotificationTimes | undefined,
    time: number
): NotificationTimes => {
    const index = (times ?? []).indexOf(time)
    return (times ?? []).filter((_, position) => position !== index)
}
