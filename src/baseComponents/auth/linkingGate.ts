/**
 * Whether an account linking step runs, kept apart from the sign-in form so
 * the login components read it without loading the form.
 */

// The pending link of a linking step that continues as a redirect (blocked
// popup), read on return (see accountLinking)
export const pendingLinkStorageKey = 'openfeedback.pendingAccountLink'

export const readStoredPendingLink = (): string | null => {
    try {
        return sessionStorage.getItem(pendingLinkStorageKey)
    } catch {
        return null
    }
}

let linksInProgress = 0

/**
 * Whether an account linking step is running, or waits for its redirect to
 * return. The login components then leave the user to the sign-in form: the
 * existing account signs in first and gets the credential afterwards, and
 * the form reports the user (onSignIn) once that is settled.
 */
export const isLinkingAccount = (): boolean =>
    linksInProgress > 0 || readStoredPendingLink() !== null

/** Runs one linking step, during which isLinkingAccount is true */
export const whileLinkingAccount = async <T>(
    step: () => Promise<T>
): Promise<T> => {
    linksInProgress++
    try {
        return await step()
    } finally {
        linksInProgress--
    }
}
