import {
    type AuthError,
    linkWithCredential,
    OAuthCredential,
    type User,
} from 'firebase/auth'
import { errorCode } from './authErrorMessage.ts'
import {
    isOAuthProviderId,
    type OAuthProviderId,
    oauthProviders,
} from './oauthProviders.ts'
import type { SignInMethod } from './ProviderButton.tsx'
import {
    pendingLinkStorageKey,
    readStoredPendingLink,
    whileLinkingAccount,
} from './linkingGate.ts'

/**
 * A popup sign-in that met an account with the same email and another
 * sign-in method: its credential is added to that account once the user has
 * signed in to it.
 */
export interface PendingLink {
    email: string
    providerId: OAuthProviderId
    credential: OAuthCredential
}

/**
 * Thrown by a sign-in that needs the account linking step. It keeps the
 * Firebase code, so a form that does not offer linking shows the same
 * message as before.
 */
export class AccountLinkRequired extends Error {
    readonly code = 'auth/account-exists-with-different-credential'

    constructor(readonly pending: PendingLink) {
        super('Sign in with the existing account to link this one')
        this.name = 'AccountLinkRequired'
    }
}

/**
 * The pending link of an `auth/account-exists-with-different-credential`
 * error, or null when the error has no email or credential to link.
 */
export const pendingLinkFromError = (
    error: unknown,
    providerId: OAuthProviderId
): PendingLink | null => {
    if (errorCode(error) !== 'auth/account-exists-with-different-credential') {
        return null
    }
    const authError = error as AuthError
    const email = authError.customData?.email
    const credential = oauthProviders[providerId].credentialFromError(authError)
    return email && credential ? { email, providerId, credential } : null
}

/** Methods the existing account may use to sign in */
export type LinkMethod = Exclude<SignInMethod, 'phone'>

const linkMethodBySignInMethod: Record<string, LinkMethod> = {
    'google.com': 'google',
    'github.com': 'github',
    password: 'email',
}
const linkMethodByProvider: Record<OAuthProviderId, LinkMethod> = {
    'google.com': 'google',
    'github.com': 'github',
}

/**
 * The methods to offer for signing in to the existing account: the ones
 * `fetchSignInMethodsForEmail` returned, without the pending one, or all of
 * them (except the pending one) when it returned none, as it does with email
 * enumeration protection. When the account only has the pending provider
 * (another account of it, e.g. a second GitHub account with the same email),
 * that one is offered: the link then fails, but the user can sign in.
 */
export const linkMethods = (
    signInMethods: string[],
    pendingProviderId: OAuthProviderId
): LinkMethod[] => {
    const pending = linkMethodByProvider[pendingProviderId]
    const all: LinkMethod[] = ['google', 'github', 'email']
    const known = all.filter((method) =>
        signInMethods.some((id) => linkMethodBySignInMethod[id] === method)
    )
    const others = (methods: LinkMethod[]) =>
        methods.filter((method) => method !== pending)
    if (known.length === 0) {
        return others(all)
    }
    return others(known).length > 0 ? others(known) : known
}

const normalizeEmail = (email: string) => email.trim().toLowerCase()

/** Whether the user's account, or one of its providers, uses this email */
export const accountUsesEmail = (
    user: Pick<User, 'email' | 'providerData'>,
    email: string
): boolean => {
    const wanted = normalizeEmail(email)
    return [user.email, ...user.providerData.map((info) => info.email)].some(
        (candidate) => !!candidate && normalizeEmail(candidate) === wanted
    )
}

export type LinkResult =
    | { status: 'linked'; user: User }
    /** Signed in to another account than the email's: nothing linked */
    | { status: 'wrongAccount'; user: User }
    /** Signed in to the right account, the credential could not be added */
    | { status: 'linkFailed'; user: User; error: unknown }

/**
 * Adds the pending credential to the account the user just signed in to,
 * when it is the account of the pending email. Never signs anyone out: a
 * user signed in to another account stays signed in to it.
 */
export const linkPendingCredential = async (
    user: User,
    pending: PendingLink,
    link: typeof linkWithCredential = linkWithCredential
): Promise<LinkResult> => {
    if (!accountUsesEmail(user, pending.email)) {
        return { status: 'wrongAccount', user }
    }
    try {
        return {
            status: 'linked',
            user: (await link(user, pending.credential)).user,
        }
    } catch (error) {
        return { status: 'linkFailed', user, error }
    }
}

/**
 * Keeps the pending link through a redirect (blocked popup), for SignIn to
 * finish on return. Only then: it holds the provider's tokens.
 */
export const savePendingLink = ({
    email,
    providerId,
    credential,
}: PendingLink) => {
    try {
        sessionStorage.setItem(
            pendingLinkStorageKey,
            JSON.stringify({
                email,
                providerId,
                credential: credential.toJSON(),
            })
        )
    } catch {
        // Without storage the redirect signs in without linking
    }
}

/** The stored pending link, removed from the storage */
export const takePendingLink = (): PendingLink | null => {
    const stored = readStoredPendingLink()
    if (stored === null) {
        return null
    }
    try {
        sessionStorage.removeItem(pendingLinkStorageKey)
        const { email, providerId, credential } = JSON.parse(stored)
        const restored = OAuthCredential.fromJSON(credential)
        return typeof email === 'string' &&
            isOAuthProviderId(providerId) &&
            restored
            ? { email, providerId, credential: restored }
            : null
    } catch {
        return null
    }
}

/**
 * Signs in to the existing account (`signIn`), then adds the pending
 * credential to it. While it runs, the login components leave the user to
 * the form (see isLinkingAccount). Null when the sign-in continued as a
 * redirect (it then stored the pending link, see savePendingLink, and
 * SignIn finishes on return).
 */
export const signInAndLink = (
    pending: PendingLink,
    signIn: () => Promise<User | null>,
    link?: typeof linkWithCredential
): Promise<LinkResult | null> =>
    whileLinkingAccount(async () => {
        const user = await signIn()
        return user ? linkPendingCredential(user, pending, link) : null
    })
