/** Translation keys under `auth.signIn.errors` */
export type SignInErrorKey =
    | 'wrongPassword'
    | 'userNotFound'
    | 'emailInUse'
    | 'invalidEmail'
    | 'weakPassword'
    | 'tooManyRequests'
    | 'network'
    | 'popupBlocked'
    | 'otherProvider'
    | 'userDisabled'
    | 'invalidPhone'
    | 'invalidCode'
    | 'codeExpired'
    | 'unknown'

const errorKeyByCode: Record<string, SignInErrorKey> = {
    'auth/wrong-password': 'wrongPassword',
    // With email enumeration protection, a wrong password and an unknown
    // email both come back as invalid-credential
    'auth/invalid-credential': 'wrongPassword',
    'auth/invalid-login-credentials': 'wrongPassword',
    'auth/user-not-found': 'userNotFound',
    'auth/email-already-in-use': 'emailInUse',
    'auth/invalid-email': 'invalidEmail',
    'auth/missing-email': 'invalidEmail',
    'auth/weak-password': 'weakPassword',
    'auth/too-many-requests': 'tooManyRequests',
    'auth/network-request-failed': 'network',
    'auth/popup-blocked': 'popupBlocked',
    'auth/account-exists-with-different-credential': 'otherProvider',
    'auth/credential-already-in-use': 'otherProvider',
    'auth/user-disabled': 'userDisabled',
    'auth/invalid-phone-number': 'invalidPhone',
    'auth/missing-phone-number': 'invalidPhone',
    'auth/invalid-verification-code': 'invalidCode',
    'auth/missing-verification-code': 'invalidCode',
    'auth/code-expired': 'codeExpired',
}

/** The user closed the popup or opened another one: nothing to report */
const silentCodes = new Set([
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    'auth/user-cancelled',
])

const codeOf = (error: unknown): string | undefined =>
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
        ? error.code
        : undefined

/**
 * The `auth.signIn.errors` key to show for a sign-in error, or null when the
 * user cancelled and nothing should be shown.
 */
export const signInErrorKey = (error: unknown): SignInErrorKey | null => {
    const code = codeOf(error)
    if (code && silentCodes.has(code)) {
        return null
    }
    return (code && errorKeyByCode[code]) || 'unknown'
}
