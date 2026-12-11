import { withAnalytics } from '../../firebase.ts'

export const trackUserId = (userId: string) => {
    withAnalytics(({ setUserId }, analytics) => setUserId(analytics, userId))
}

export const trackLogin = (isAnonymous: boolean) => {
    withAnalytics(({ logEvent }, analytics) =>
        logEvent(analytics, 'login', {
            method: isAnonymous ? 'anonymous' : 'account',
        })
    )
}

export const trackSignIn = (isAnonymous: boolean) => {
    withAnalytics(({ logEvent }, analytics) =>
        logEvent(analytics, 'sign_up', {
            method: isAnonymous ? 'anonymous' : 'account',
        })
    )
}
