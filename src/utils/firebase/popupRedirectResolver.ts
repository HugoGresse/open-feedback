import {
    browserPopupRedirectResolver,
    type PopupRedirectResolver,
} from 'firebase/auth'

type ResolverClass = new () => object

/**
 * `browserPopupRedirectResolver`, minus its early start on mobile browsers
 * and Safari. There, Auth loads the Google API script and the auth iframe
 * (apis.google.com, then `/__/auth/iframe`) while it initializes, so that a
 * sign-in popup can open on the tap itself; Auth, and with it the first
 * Firestore request, waits for that: three sequential requests before the
 * project of a voter is even asked for.
 *
 * Without the early start, the resolver still does everything else: it
 * finishes a pending redirect sign-in (loading the iframe then), and keeps a
 * stored user that an abandoned `linkWithRedirect` left with a redirect event
 * id (without a resolver, Auth discards that user, and the voter gets a new
 * anonymous account, losing their votes). Only a page that offers a popup
 * sign-in needs the iframe loaded beforehand.
 *
 * `_shouldInitProactively` is internal to Firebase Auth:
 * popupRedirectResolver.spec.ts fails when a Firebase release renames it.
 */
let resolverWithoutEarlyStart: PopupRedirectResolver | null = null

export const popupRedirectResolver = ({
    signInPage,
}: {
    signInPage: boolean
}): PopupRedirectResolver => {
    if (signInPage) {
        return browserPopupRedirectResolver
    }
    // Declared on first use: outside a browser, Firebase Auth exports no
    // resolver class to extend. One class, as initializeAuth compares its
    // options when called again (a hot reload of firebase.ts).
    if (!resolverWithoutEarlyStart) {
        class ResolverWithoutEarlyStart extends (browserPopupRedirectResolver as unknown as ResolverClass) {
            get _shouldInitProactively() {
                return false
            }
        }
        resolverWithoutEarlyStart =
            ResolverWithoutEarlyStart as unknown as PopupRedirectResolver
    }
    return resolverWithoutEarlyStart
}

/**
 * Whether the app opened at `pathname` offers a popup sign-in: the admin, the
 * super admin, and the home page that links to them. The voter pages of a
 * project (`/:projectId/...`, see App.tsx) never do.
 */
export const isSignInPage = (pathname: string): boolean => {
    // Routes match whatever the case (React Router)
    const firstSegment = (pathname.split('/')[1] ?? '').toLowerCase()
    return ['', 'admin', 'superadmin'].includes(firstSegment)
}
