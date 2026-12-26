import { initializeApp } from 'firebase/app'
import {
    connectFirestoreEmulator,
    type Firestore,
    initializeFirestore,
} from 'firebase/firestore'
import {
    browserLocalPersistence,
    browserSessionPersistence,
    connectAuthEmulator,
    debugErrorMap,
    indexedDBLocalPersistence,
    initializeAuth,
    useDeviceLanguage,
} from 'firebase/auth'
import type { Analytics } from 'firebase/analytics'
import type {
    HttpsCallableOptions,
    HttpsCallableResult,
} from 'firebase/functions'
import type { DatedVoteSummary } from '../functions/src/helpers/voteSummary.ts'
import {
    isSignInPage,
    popupRedirectResolver,
} from './utils/firebase/popupRedirectResolver'
import { loadOnce } from './utils/loadOnce'
import { whenIdle } from './utils/whenIdle'

export const isUsingEmulators = import.meta.env.VITE_EMULATORS === 'true'

const config = {
    apiKey: import.meta.env.VITE_API_KEY,
    authDomain: import.meta.env.VITE_AUTH_DOMAIN,
    databaseURL: import.meta.env.VITE_DATABASE_URL,
    projectId: import.meta.env.VITE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_STORAGE_BUCKET,
    appId: import.meta.env.VITE_APPID,
    measurementId: import.meta.env.VITE_MEASUREMENT_ID,
}
export const firebaseApp = initializeApp(config)

// getAuth() setup, plus the full error messages the compat API installed
export const authProvider = initializeAuth(firebaseApp, {
    persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
    ],
    // Kept on voter pages too, see popupRedirectResolver.ts
    popupRedirectResolver: popupRedirectResolver({
        signInPage: isSignInPage(window.location.pathname),
    }),
    errorMap: debugErrorMap,
})
// Fix issue with Cypress, see https://github.com/cypress-io/cypress/issues/6350#issuecomment-697122434
const firestoreSettings = isUsingEmulators
    ? { experimentalForceLongPolling: true }
    : {}
export const fireStoreMainInstance = initializeFirestore(
    firebaseApp,
    firestoreSettings
)

let publicReadsInstance: Firestore | null = null
/**
 * Firestore for what the voter pages read and anyone may read (the project,
 * its talks and speakers, the vote results), on an app without Auth.
 *
 * Firestore restarts its connection when its user changes, and sends the
 * reads in flight again: on the main instance, the anonymous sign-in of a new
 * voter, two requests long, held back the project and its talks by as much.
 * Here, they load while the voter signs in. Votes, which need the user, stay
 * on fireStoreMainInstance.
 */
export const getPublicReadsFirestore = (): Firestore => {
    if (!publicReadsInstance) {
        publicReadsInstance = initializeFirestore(
            initializeApp(config, 'publicReads'),
            firestoreSettings
        )
        if (isUsingEmulators) {
            connectFirestoreEmulator(publicReadsInstance, '127.0.0.1', 8080)
        }
    }
    return publicReadsInstance
}

// Analytics, Performance Monitoring and Cloud Functions are not needed to
// render a page: their SDKs load in chunks of their own, after it.

type AnalyticsSdk = typeof import('firebase/analytics')
const loadAnalytics = loadOnce(() =>
    import('firebase/analytics').then((sdk) => ({
        sdk,
        analytics: sdk.getAnalytics(firebaseApp),
    }))
)
const firstIdle = whenIdle()
const logAnalyticsError = (error: unknown) => {
    // biome-ignore lint/suspicious/noConsole: intentional log
    console.warn('Analytics failed to load', error)
}
if (config.measurementId) {
    // Logs the page view
    firstIdle.then(loadAnalytics).catch(logAnalyticsError)
}

/** Runs `track` once Analytics is loaded; never when it is not configured. */
export const withAnalytics = (
    track: (sdk: AnalyticsSdk, analytics: Analytics) => void
) => {
    if (!config.measurementId) {
        return
    }
    firstIdle
        .then(loadAnalytics)
        .then(({ sdk, analytics }) => track(sdk, analytics))
        .catch(logAnalyticsError)
}

if (import.meta.env.PROD) {
    firstIdle
        .then(() => import('firebase/performance'))
        .then(({ getPerformance }) => getPerformance(firebaseApp))
        .catch((error: unknown) => {
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.warn('Performance Monitoring failed to load', error)
        })
}

const loadFunctions = loadOnce(() =>
    import('firebase/functions').then((sdk) => {
        const instance = sdk.getFunctions(firebaseApp)
        if (isUsingEmulators) {
            sdk.connectFunctionsEmulator(instance, '127.0.0.1', 5001)
        }
        return { sdk, instance }
    })
)
const callable =
    <RequestData = unknown, ResponseData = unknown>(
        name: string,
        options?: HttpsCallableOptions
    ) =>
    async (data: RequestData): Promise<HttpsCallableResult<ResponseData>> => {
        const { sdk, instance } = await loadFunctions()
        return sdk.httpsCallable<RequestData, ResponseData>(
            instance,
            name,
            options
        )(data)
    }
export const functions = {
    alert: callable('alert'),
    deleteProject: callable('deleteProject'),
    deleteOrganization: callable('deleteOrganization'),
    deleteAnonymousUser: callable<{ idToken: string }, string>(
        'deleteAnonymousUser'
    ),
    reportComment: callable<
        { projectId: string; talkId: string; voteId: string },
        { status: 'sent' | 'alreadyReported' | 'quotaReached' }
    >('reportComment'),
    refreshVoteSummary: callable<{ projectId: string }, DatedVoteSummary>(
        'refreshVoteSummary',
        // Longer than the function may run
        { timeout: 130_000 }
    ),
}
export const HttpsFunctionsUrl = {
    sendContactEmail: isUsingEmulators
        ? `http://127.0.0.1:5001/${config.projectId}/us-central1/sendContactEmail`
        : `https://us-central1-${config.projectId}.cloudfunctions.net/sendContactEmail`,
}
useDeviceLanguage(authProvider)

if (isUsingEmulators) {
    // biome-ignore lint/suspicious/noConsole: intentional log
    console.log('ℹ️ App is using Firebase Emulators')
    connectAuthEmulator(authProvider, 'http://127.0.0.1:9099')
    connectFirestoreEmulator(fireStoreMainInstance, '127.0.0.1', 8080)
}
