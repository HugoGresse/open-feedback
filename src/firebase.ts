import { initializeApp } from 'firebase/app'
import {
    connectFirestoreEmulator,
    initializeFirestore,
} from 'firebase/firestore'
import {
    browserLocalPersistence,
    browserPopupRedirectResolver,
    browserSessionPersistence,
    connectAuthEmulator,
    debugErrorMap,
    indexedDBLocalPersistence,
    initializeAuth,
    useDeviceLanguage,
} from 'firebase/auth'
import type { Analytics } from 'firebase/analytics'
import type { HttpsCallableResult } from 'firebase/functions'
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
    popupRedirectResolver: browserPopupRedirectResolver,
    errorMap: debugErrorMap,
})
export const fireStoreMainInstance = initializeFirestore(
    firebaseApp,
    // Fix issue with Cypress, see https://github.com/cypress-io/cypress/issues/6350#issuecomment-697122434
    isUsingEmulators ? { experimentalForceLongPolling: true } : {}
)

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
    <RequestData = unknown, ResponseData = unknown>(name: string) =>
    async (data: RequestData): Promise<HttpsCallableResult<ResponseData>> => {
        const { sdk, instance } = await loadFunctions()
        return sdk.httpsCallable<RequestData, ResponseData>(
            instance,
            name
        )(data)
    }
export const functions = {
    alert: callable('alert'),
    deleteProject: callable('deleteProject'),
    deleteOrganization: callable('deleteOrganization'),
    deleteAnonymousUser: callable<{ idToken: string }, string>(
        'deleteAnonymousUser'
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
