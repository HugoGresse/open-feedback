import type { User } from 'firebase/auth'
import { resolveAnonymousUpgradeConflict } from '../../utils/auth/resolveAnonymousUpgradeConflict.ts'

// What a link to an anonymous user fails with when the account exists:
// popup and email (credential/email already in use), phone (the number
// belongs to another account, the error carries a temporary proof)
const mergeConflictCodes = new Set([
    'auth/credential-already-in-use',
    'auth/email-already-in-use',
    'auth/account-exists-with-different-credential',
])

export const isMergeConflict = (error: unknown): boolean =>
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    mergeConflictCodes.has(error.code)

/**
 * Signs in an anonymous user with another account, what firebaseui did with
 * `autoUpgradeAnonymousUsers`:
 * - the account is new: `link` attaches it to the anonymous user, which keeps
 *   its uid and the data keyed on it;
 * - the account exists: the link fails with a merge conflict, the existing
 *   account signs in with the credential the error carries, and the
 *   anonymous account is deleted (see resolveAnonymousUpgradeConflict).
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
