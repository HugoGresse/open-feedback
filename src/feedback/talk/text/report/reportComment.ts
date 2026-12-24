import { functions } from '../../../../firebase.ts'

export type ReportOutcome = 'sent' | 'alreadyReported' | 'failed'

export const reportComment = async (
    projectId: string,
    voteId: string
): Promise<ReportOutcome> => {
    try {
        const { data } = await functions.reportComment({ projectId, voteId })
        return data.status
    } catch (error) {
        // biome-ignore lint/suspicious/noConsole: intentional log
        console.error('Unable to report the comment', error)
        return 'failed'
    }
}
