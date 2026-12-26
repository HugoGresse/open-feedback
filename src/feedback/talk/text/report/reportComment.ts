import { functions } from '../../../../firebase.ts'

export interface CommentIds {
    projectId: string
    talkId: string
    voteId: string
}

export type ReportOutcome =
    | 'sent'
    | 'alreadyReported'
    | 'quotaReached'
    | 'notFound'
    | 'unreachable'
    | 'failed'

/** The errors that another try would not solve. */
const FINAL_OUTCOMES: Partial<Record<string, ReportOutcome>> = {
    // Hidden or deleted since the page has loaded it
    'functions/not-found': 'notFound',
    'functions/failed-precondition': 'unreachable',
}

export const reportComment = async (
    comment: CommentIds
): Promise<ReportOutcome> => {
    try {
        const { data } = await functions.reportComment(comment)
        return data.status
    } catch (error) {
        // biome-ignore lint/suspicious/noConsole: intentional log
        console.error('Unable to report the comment', error)
        const { code = '' } = error as { code?: string }
        return FINAL_OUTCOMES[code] ?? 'failed'
    }
}
