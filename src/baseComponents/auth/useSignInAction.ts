import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { signInErrorKey } from './authErrorMessage.ts'

/**
 * Runs one sign-in step at a time: `busy` while it runs, `error` holds the
 * translated message when it fails (nothing when the user cancelled).
 */
export const useSignInAction = ({ password = false } = {}) => {
    const { t } = useTranslation()
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)

    /** Shows the message of a sign-in error */
    const fail = (caught: unknown) => {
        const key = signInErrorKey(caught, { password })
        if (key === 'unknown') {
            // biome-ignore lint/suspicious/noConsole: the message shown is generic
            console.warn('Sign-in failed', caught)
        }
        setError(key && t(`auth.signIn.errors.${key}`))
    }

    const run = async (action: () => Promise<void>): Promise<boolean> => {
        setBusy(true)
        setError(null)
        try {
            await action()
            return true
        } catch (caught) {
            fail(caught)
            return false
        } finally {
            setBusy(false)
        }
    }

    return { busy, error, setError, run, fail }
}
