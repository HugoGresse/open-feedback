import type { User } from 'firebase/auth'
import { resolveAnonymousUpgradeConflict } from '../../utils/auth/resolveAnonymousUpgradeConflict.ts'
import { errorCode } from './authErrorMessage.ts'

// What linking to an anonymous user fails with when the account exists:
// popup and email (credential/email already in use), phone (the number
// belongs to another account, the error carries a temporary proof)
const mergeConflictCodes = new Set([
    'auth/credential-already-in-use',
    'auth/email-already-in-use',
    'auth/account-exists-with-different-credential',
])

export const isMergeConflict = (error: unknown): boolean =>
    mergeConflictCodes.has(errorCode(error) ?? '')

/**
 * Signs an anonymous user in with another account (firebaseui's
 * `autoUpgradeAnonymousUsers`): a new account is linked to the anonymous
 * user, which keeps its uid and the data keyed on it; an existing one fails
 * the link with a merge conflict, then signs in with the credential the
 * error carries and the anonymous account is deleted.
 */
export const upgradeAnonymousUser = async <Credential>({
    anonymousUser,
    link,
    conflictCredential,
    signInWithCredential,
    deleteAnonymousAccount,
}: {
    anonymousUser: User
    link: () => Promise<{ user: User }>
    conflictCredential: (error: unknown) => Credential | null
    signInWithCredential: (credential: Credential) => Promise<{ user: User }>
    deleteAnonymousAccount: (idToken: string) => Promise<unknown>
}): Promise<User> => {
    try {
        return (await link()).user
    } catch (error) {
        const credential = isMergeConflict(error)
            ? conflictCredential(error)
            : null
        if (!credential) {
            throw error
        }
        const { user } = await resolveAnonymousUpgradeConflict(
            anonymousUser,
            () => signInWithCredential(credential),
            deleteAnonymousAccount
        )
        return user
    }
}
