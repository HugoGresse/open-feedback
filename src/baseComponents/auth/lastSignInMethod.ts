import {
    type Auth,
    onIdTokenChanged,
    type Unsubscribe,
    type User,
} from 'firebase/auth'
import type { SignInMethod } from './ProviderButton.tsx'

const storageKey = 'openfeedback.lastSignInMethod'

const methodsByProvider: Record<string, SignInMethod> = {
    'google.com': 'google',
    'github.com': 'github',
    password: 'email',
    phone: 'phone',
}

const methods = new Set<string>(Object.values(methodsByProvider))

/** The button for a Firebase sign-in provider, null for one we have none for */
export const signInMethodOf = (
    providerId: string | null | undefined
): SignInMethod | null =>
    providerId && Object.hasOwn(methodsByProvider, providerId)
        ? methodsByProvider[providerId]
        : null

// localStorage throws when the browser blocks site data
const browserStorage = (): Storage | null => {
    try {
        return globalThis.localStorage ?? null
    } catch {
        return null
    }
}

/** The method this browser last signed in with, to point it out */
export const readLastSignInMethod = (
    storage: Storage | null = browserStorage()
): SignInMethod | null => {
    try {
        const stored = storage?.getItem(storageKey) ?? null
        return stored !== null && methods.has(stored)
            ? (stored as SignInMethod)
            : null
    } catch {
        return null
    }
}

/**
 * Remembers the method `user` signed in with: the ID token names it
 * (`sign_in_provider`). After a link it names the linked provider, the one
 * the user chose first. Anonymous and unknown providers are not remembered.
 */
export const rememberSignInMethod = async (
    user: User,
    storage: Storage | null = browserStorage()
): Promise<SignInMethod | null> => {
    try {
        const { signInProvider } = await user.getIdTokenResult()
        const method = signInMethodOf(signInProvider)
        if (method) {
            storage?.setItem(storageKey, method)
        }
        return method
    } catch (error) {
        // biome-ignore lint/suspicious/noConsole: intentional log
        console.warn('Could not remember the sign-in method', error)
        return null
    }
}

/**
 * Remembers the method of every sign-in on `auth`, whatever its path (popup,
 * redirect, form, link, another tab): a new ID token comes with each, the
 * same uid included (anonymous upgrade, link). A restored session's token
 * names the method it started with.
 */
export const watchSignInMethod = (
    auth: Auth,
    storage: Storage | null = browserStorage()
): Unsubscribe =>
    onIdTokenChanged(auth, (user) => {
        if (user && !user.isAnonymous) {
            void rememberSignInMethod(user, storage)
        }
    })
