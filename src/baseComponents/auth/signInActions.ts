import {
    type ApplicationVerifier,
    type AuthError,
    createUserWithEmailAndPassword,
    EmailAuthProvider,
    fetchSignInMethodsForEmail,
    getRedirectResult,
    linkWithCredential,
    linkWithPhoneNumber,
    linkWithPopup,
    linkWithRedirect,
    PhoneAuthProvider,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithEmailAndPassword,
    signInWithPhoneNumber,
    signInWithPopup,
    signInWithRedirect,
    updateProfile,
    type User,
} from 'firebase/auth'
import { authProvider, functions } from '../../firebase.ts'
import { resolveAnonymousUpgradeConflict } from '../../utils/auth/resolveAnonymousUpgradeConflict.ts'
import { errorCode } from './authErrorMessage.ts'
import {
    isMergeConflict,
    upgradeAnonymousUser,
} from './upgradeAnonymousUser.ts'
import {
    isOAuthProviderId,
    type OAuthProviderId,
    oauthProviders,
} from './oauthProviders.ts'
import {
    AccountLinkRequired,
    type LinkMethod,
    type LinkResult,
    linkMethods,
    type PendingLink,
    pendingLinkFromError,
    savePendingLink,
    signInAndLink,
    takePendingLink,
} from './accountLinking.ts'

const currentAnonymousUser = () => {
    const user = authProvider.currentUser
    return user?.isAnonymous ? user : null
}

const deleteAnonymousAccount = (idToken: string) =>
    functions.deleteAnonymousUser({ idToken })

const signInWithCredentialHere = (
    credential: Parameters<typeof signInWithCredential>[1]
) => signInWithCredential(authProvider, credential)

// Survives the redirect, so the result can be read on return
const redirectProviderKey = 'openfeedback.signInRedirectProvider'
const takeRedirectProvider = (): OAuthProviderId | null => {
    try {
        const id = sessionStorage.getItem(redirectProviderKey)
        sessionStorage.removeItem(redirectProviderKey)
        return isOAuthProviderId(id) ? id : null
    } catch {
        return null
    }
}

/** Whether a sign-in left for a redirect that this page has not finished */
export const awaitingRedirect = (): boolean => {
    try {
        return sessionStorage.getItem(redirectProviderKey) !== null
    } catch {
        return false
    }
}

/** The signed-in user, unless there is none or it is anonymous */
export const currentPermanentUser = (): User | null => {
    const user = authProvider.currentUser
    return user && !user.isAnonymous ? user : null
}

/**
 * Popup sign-in, upgrading an anonymous user. When the popup is blocked (in-app
 * browsers), the same sign-in continues as a redirect (`beforeRedirect` runs
 * first): the page leaves, and completeRedirectSignIn finishes it on return.
 */
const signInWithOAuth = async (
    providerId: OAuthProviderId,
    {
        loginHint,
        beforeRedirect,
    }: { loginHint?: string; beforeRedirect?: () => void } = {}
): Promise<User | null> => {
    const { create, credentialFromError } = oauthProviders[providerId]
    const provider = create()
    if (loginHint && providerId === 'google.com') {
        provider.setCustomParameters({ login_hint: loginHint })
    }
    const anonymousUser = currentAnonymousUser()
    try {
        if (!anonymousUser) {
            return (await signInWithPopup(authProvider, provider)).user
        }
        return await upgradeAnonymousUser({
            anonymousUser,
            link: () => linkWithPopup(anonymousUser, provider),
            conflictCredential: (error) =>
                credentialFromError(error as AuthError),
            signInWithCredential: signInWithCredentialHere,
            deleteAnonymousAccount,
        })
    } catch (error) {
        if (errorCode(error) !== 'auth/popup-blocked') {
            throw accountLinkError(error, providerId)
        }
        try {
            sessionStorage.setItem(redirectProviderKey, providerId)
        } catch {
            throw error
        }
        beforeRedirect?.()
        // Never settles: the page leaves
        await (anonymousUser
            ? linkWithRedirect(anonymousUser, provider)
            : signInWithRedirect(authProvider, provider))
        return null
    }
}

/**
 * An account with the same email and another sign-in method exists: the
 * error becomes an AccountLinkRequired, for the form to offer linking
 */
const accountLinkError = (error: unknown, providerId: OAuthProviderId) => {
    const pending = pendingLinkFromError(error, providerId)
    return pending ? new AccountLinkRequired(pending) : error
}

export const signInWithGoogle = () => signInWithOAuth('google.com')
export const signInWithGithub = () => signInWithOAuth('github.com')

/**
 * Finishes a sign-in that went through a redirect, resolving with its user,
 * or null when there was none. An existing account met by an anonymous user
 * is signed in from the error's credential, as with the popup.
 */
export const completeRedirectSignIn = async (): Promise<User | null> => {
    const providerId = takeRedirectProvider()
    if (!providerId) {
        return null
    }
    const anonymousUser = currentAnonymousUser()
    try {
        const result = await getRedirectResult(authProvider)
        // Auth keeps the result of the redirect it finished at start-up
        // until it is read: once that session has ended (signed out since,
        // the form shown again), it is no sign-in any more
        return result && result.user.uid === authProvider.currentUser?.uid
            ? result.user
            : null
    } catch (redirectError) {
        if (!anonymousUser) {
            throw accountLinkError(redirectError, providerId)
        }
        const { credentialFromError } = oauthProviders[providerId]
        return upgradeAnonymousUser({
            anonymousUser,
            link: () => Promise.reject(redirectError),
            conflictCredential: (error) =>
                credentialFromError(error as AuthError),
            signInWithCredential: signInWithCredentialHere,
            deleteAnonymousAccount,
        }).catch((error: unknown) => {
            throw accountLinkError(error, providerId)
        })
    }
}

/**
 * The methods to offer for the existing account of a pending link. With
 * email enumeration protection on, Firebase does not tell: all of them.
 */
export const existingAccountMethods = async (
    pending: PendingLink
): Promise<LinkMethod[]> => {
    const signInMethods = await fetchSignInMethodsForEmail(
        authProvider,
        pending.email
    ).catch(() => [])
    return linkMethods(signInMethods, pending.providerId)
}

/**
 * Signs in to the existing account of a pending link with one of its
 * methods, then adds the pending credential to it. A blocked popup continues
 * as a redirect with the pending link stored: SignIn finishes it on return.
 */
export const signInToLinkAccount = (
    pending: PendingLink,
    method: LinkMethod,
    password = ''
): Promise<LinkResult | null> =>
    signInAndLink(pending, async () => {
        const options = { beforeRedirect: () => savePendingLink(pending) }
        try {
            switch (method) {
                case 'google':
                    return await signInWithOAuth('google.com', {
                        ...options,
                        loginHint: pending.email,
                    })
                case 'github':
                    return await signInWithOAuth('github.com', options)
                case 'email':
                    return await signInWithEmail(pending.email, password)
            }
        } catch (error) {
            // The redirect did not start after all
            takePendingLink()
            throw error
        }
    })

/**
 * Signs in an existing email account. An anonymous user cannot be linked to
 * it (the email is taken): the account signs in, then the anonymous account
 * is deleted. A wrong password fails before anything is deleted.
 */
export const signInWithEmail = async (
    email: string,
    password: string
): Promise<User> => {
    const signIn = () =>
        signInWithEmailAndPassword(authProvider, email, password)
    const anonymousUser = currentAnonymousUser()
    const { user } = anonymousUser
        ? await resolveAnonymousUpgradeConflict(
              anonymousUser,
              signIn,
              deleteAnonymousAccount
          )
        : await signIn()
    return user
}

/** Creates an email account, on the anonymous user when there is one */
export const createEmailAccount = async (
    email: string,
    password: string,
    displayName: string
): Promise<User> => {
    const anonymousUser = currentAnonymousUser()
    const { user } = anonymousUser
        ? await linkWithCredential(
              anonymousUser,
              EmailAuthProvider.credential(email, password)
          )
        : await createUserWithEmailAndPassword(authProvider, email, password)
    // The account exists from here: a missing name must not fail the sign-in
    await updateProfile(user, { displayName }).catch((error: unknown) => {
        // biome-ignore lint/suspicious/noConsole: intentional log
        console.warn('Could not set the account name', error)
    })
    return user
}

export const sendPasswordReset = (email: string) =>
    sendPasswordResetEmail(authProvider, email)

export type PhoneCodeCheck = (code: string) => Promise<User>

/** Sends the code by SMS, returns the step that checks it and signs in */
export const sendPhoneCode = async (
    phoneNumber: string,
    verifier: ApplicationVerifier
): Promise<PhoneCodeCheck> => {
    const anonymousUser = currentAnonymousUser()
    if (!anonymousUser) {
        const confirmation = await signInWithPhoneNumber(
            authProvider,
            phoneNumber,
            verifier
        )
        return async (code) => (await confirmation.confirm(code)).user
    }
    const confirmation = await linkWithPhoneNumber(
        anonymousUser,
        phoneNumber,
        verifier
    )
    // A code is used once: when the existing account then fails to sign in,
    // a retry starts again from the conflict and its temporary proof
    let conflict: unknown = null
    return (code) => {
        if (authProvider.currentUser !== anonymousUser) {
            return Promise.reject(new Error('The signed-in user changed'))
        }
        return upgradeAnonymousUser({
            anonymousUser,
            link: () =>
                conflict
                    ? Promise.reject(conflict)
                    : confirmation.confirm(code).catch((error: unknown) => {
                          if (isMergeConflict(error)) {
                              conflict = error
                          }
                          throw error
                      }),
            conflictCredential: (error) =>
                PhoneAuthProvider.credentialFromError(error as AuthError),
            signInWithCredential: signInWithCredentialHere,
            deleteAnonymousAccount,
        })
    }
}
