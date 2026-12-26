import { describe, expect, it } from 'vitest'
import {
    decideReport,
    keepRecent,
    MAX_NOTIFICATIONS_PER_COMMENT,
    MAX_NOTIFICATIONS_PER_EVENT,
    MAX_NOTIFICATIONS_PER_REPORTER,
    REPORT_WINDOW_MS,
    removeOne,
} from './reportLimits'

const times = (count: number) => Array.from({ length: count }, (_, i) => i)

describe('decideReport', () => {
    const report = {
        alreadyReported: false,
        commentTimes: [],
        isCommentSent: true,
        reporterTimes: [],
        eventTimes: [],
        canNotifyMembers: true,
    }

    it('notifies the members under the limits', () => {
        expect(
            decideReport({
                ...report,
                commentTimes: times(MAX_NOTIFICATIONS_PER_COMMENT - 1),
                reporterTimes: times(MAX_NOTIFICATIONS_PER_REPORTER - 1),
                eventTimes: times(MAX_NOTIFICATIONS_PER_EVENT - 1),
            })
        ).toBe('notify')
    })

    it('tells apart a comment reported enough from the other limits', () => {
        const eventTimes = times(MAX_NOTIFICATIONS_PER_EVENT)
        expect(
            decideReport({
                ...report,
                commentTimes: times(MAX_NOTIFICATIONS_PER_COMMENT),
                eventTimes,
            })
        ).toBe('membersAlreadyNotified')
        expect(decideReport({ ...report, eventTimes })).toBe('limitReached')
    })

    it('tells a user who used up their quota, whatever the event limit', () => {
        expect(
            decideReport({
                ...report,
                reporterTimes: times(MAX_NOTIFICATIONS_PER_REPORTER),
                eventTimes: times(MAX_NOTIFICATIONS_PER_EVENT),
            })
        ).toBe('quotaReached')
    })

    it.each([
        ['every member got too many emails', { canNotifyMembers: false }],
        [
            'no email went out for the other reports of the comment',
            {
                commentTimes: times(MAX_NOTIFICATIONS_PER_COMMENT),
                isCommentSent: false,
            },
        ],
    ])('stops when %s', (_, limit) => {
        expect(decideReport({ ...report, ...limit })).toBe('limitReached')
    })

    it('tells a user who already reported, whatever the limits', () => {
        expect(
            decideReport({
                alreadyReported: true,
                commentTimes: times(MAX_NOTIFICATIONS_PER_COMMENT),
                isCommentSent: false,
                reporterTimes: times(MAX_NOTIFICATIONS_PER_REPORTER),
                eventTimes: times(MAX_NOTIFICATIONS_PER_EVENT),
                canNotifyMembers: false,
            })
        ).toBe('alreadyReported')
    })
})

describe('keepRecent', () => {
    it('drops the notifications out of the window', () => {
        const now = 10 * REPORT_WINDOW_MS
        expect(
            keepRecent([now - REPORT_WINDOW_MS, now - 1000, now], now)
        ).toEqual([now - 1000, now])
        expect(keepRecent(undefined, now)).toEqual([])
    })
})

describe('removeOne', () => {
    it('keeps the other notifications sent at the same time', () => {
        expect(removeOne([1, 2, 2, 3], 2)).toEqual([1, 2, 3])
        expect(removeOne([1], 2)).toEqual([1])
        expect(removeOne(undefined, 2)).toEqual([])
    })
})
