import { withAnalytics } from '../../firebase.ts'

export const trackNewProject = (
    projectName: string,
    setupType: string,
    organizationId: string | null | undefined
) => {
    withAnalytics(({ logEvent }, analytics) =>
        logEvent(analytics, 'admin_new_project', {
            name: projectName,
            setup: setupType,
            organizationId: organizationId,
        })
    )
}

export const trackNewOrganization = (organizationName: string) => {
    withAnalytics(({ logEvent }, analytics) =>
        logEvent(analytics, 'admin_new_organization', {
            name: organizationName,
        })
    )
}
