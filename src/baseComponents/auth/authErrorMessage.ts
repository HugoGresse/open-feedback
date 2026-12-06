export type SignInErrorKey =
    | 'wrongPassword'
    | 'missingPassword'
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
    | 'captchaFailed'
    | 'unknown'

const errorKeyByCode: Record<string, SignInErrorKey> = {
    'auth/wrong-password': 'wrongPassword',
    'auth/missing-password': 'missingPassword',
    'auth/user-not-found': 'userNotFound',
    'auth/email-already-in-use': 'emailInUse',
    'auth/invalid-email': 'invalidEmail',
    'auth/missing-email': 'invalidEmail',
    'auth/weak-password': 'weakPassword',
    'auth/password-does-not-meet-requirements': 'weakPassword',
    'auth/too-many-requests': 'tooManyRequests',
    'auth/quota-exceeded': 'tooManyRequests',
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
    'auth/captcha-check-failed': 'captchaFailed',
    'auth/invalid-app-credential': 'captchaFailed',
}

// The user closed the popup or opened another one: nothing to report
const silentCodes = new Set([
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    'auth/user-cancelled',
])

/** The `code` of a Firebase error, if `error` has one */
export const errorCode = (error: unknown): string | undefined =>
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
        ? error.code
        : undefined

/**
 * The `auth.signIn.errors` key to show for a sign-in error, or null when the
 * user cancelled. `invalid-credential` means a wrong email or password only
 * for a password sign-in (email enumeration protection reports both that
 * way); after a popup or a phone code it is a rejected provider response.
 */
export const signInErrorKey = (
    error: unknown,
    { password = false }: { password?: boolean } = {}
): SignInErrorKey | null => {
    const code = errorCode(error)
    if (code && silentCodes.has(code)) {
        return null
    }
    if (
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials'
    ) {
        return password ? 'wrongPassword' : 'unknown'
    }
    return (code && errorKeyByCode[code]) || 'unknown'
}
