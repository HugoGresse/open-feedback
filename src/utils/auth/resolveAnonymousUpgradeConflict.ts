import type { User } from 'firebase/auth'

/**
 * Finishes the sign-in when an anonymous user picks an account that already
 * exists (firebaseui's `firebaseui/anonymous-upgrade-merge-conflict`): the
 * credential cannot be linked to the anonymous user, so the existing account
 * signs in and the anonymous account is deleted.
 *
 * The anonymous account is not deleted with `User.delete()`. In the modular
 * SDK it ends with `auth.signOut()`, which signs out whoever is current:
 * - after the sign-in, the account that just signed in;
 * - before it, the anonymous user, for good even if the sign-in then fails.
 * It also needs a sign-in of less than five minutes, which a persisted
 * anonymous session rarely has. So the sign-in goes first, and the account is
 * deleted on the server (`deleteAnonymousAccount`) from the anonymous ID token
 * read beforehand.
 *
 * Deleting the Auth account leaves its Firestore data in place: the votes an
 * anonymous user cast are keyed on its uid and stay counted (no trigger runs
 * on account deletion), there is nothing to copy to the permanent account.
 * A failed cleanup is logged and does not fail the sign-in.
 */
export const resolveAnonymousUpgradeConflict = async <T>(
    anonymousUser: Pick<User, 'isAnonymous' | 'getIdToken'> | null,
    signInWithPermanentCredential: () => Promise<T>,
    deleteAnonymousAccount: (idToken: string) => Promise<unknown>
): Promise<T> => {
    // Read while the anonymous user can still refresh it
    const idToken = anonymousUser?.isAnonymous
        ? await anonymousUser.getIdToken().catch((error: unknown) => {
              // biome-ignore lint/suspicious/noConsole: intentional log
              console.warn('Could not read the anonymous user token', error)
              return null
          })
        : null

    const result = await signInWithPermanentCredential()

    if (idToken) {
        try {
            await deleteAnonymousAccount(idToken)
        } catch (error) {
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.warn('Could not delete the anonymous user', error)
        }
    }
    return result
}
