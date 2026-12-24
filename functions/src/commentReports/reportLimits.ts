export const REPORT_WINDOW_MS = 24 * 60 * 60 * 1000
export const MAX_NOTIFICATIONS_PER_COMMENT = 3
export const MAX_NOTIFICATIONS_PER_EVENT = 20

/** Times (ms) of the notifications sent to the event members. */
export type NotificationTimes = number[]

export type ReportDecision =
    | 'notify'
    /** Counted, but the members were told about this comment enough times. */
    | 'membersAlreadyNotified'
    | 'alreadyReported'
    | 'eventLimitReached'

export const keepRecent = (
    times: NotificationTimes | undefined,
    now: number
): NotificationTimes =>
    (times ?? []).filter((time) => time > now - REPORT_WINDOW_MS)

export const decideReport = ({
    alreadyReported,
    commentTimes,
    eventTimes,
}: {
    alreadyReported: boolean
    commentTimes: NotificationTimes
    eventTimes: NotificationTimes
}): ReportDecision => {
    if (alreadyReported) {
        return 'alreadyReported'
    }
    if (commentTimes.length >= MAX_NOTIFICATIONS_PER_COMMENT) {
        return 'membersAlreadyNotified'
    }
    if (eventTimes.length >= MAX_NOTIFICATIONS_PER_EVENT) {
        return 'eventLimitReached'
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
