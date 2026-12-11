import { withAnalytics } from '../../firebase.ts'

export const trackVote = (
    projectName: string,
    projectId: string,
    voteType: string
) => {
    withAnalytics(({ logEvent }, analytics) =>
        logEvent(analytics, 'vote', {
            project_name: projectName,
            project_id: projectId,
            voteType: voteType,
        })
    )
}

export const trackUnvote = (projectName: string, projectId: string) => {
    withAnalytics(({ logEvent }, analytics) =>
        logEvent(analytics, 'unvote', {
            project_name: projectName,
            project_id: projectId,
        })
    )
}
