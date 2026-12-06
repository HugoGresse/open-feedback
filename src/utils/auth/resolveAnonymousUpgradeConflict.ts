import type { User } from 'firebase/auth'

/**
 * Finishes the sign-in when an anonymous user picks an account that already
 * exists (firebaseui's `firebaseui/anonymous-upgrade-merge-conflict`): the
 * credential cannot be linked to the anonymous user, so that user is dropped
 * and the existing account is signed in.
 *
 * The order matters. `User.delete()` ends with `auth.signOut()`, which signs
 * out whoever is the current user at that moment: deleting the anonymous user
 * after the sign-in signs the new user out again. So the anonymous user is
 * deleted first, then the permanent account is signed in, as the firebaseui
 * docs describe.
 *
 * Deleting the Auth account leaves its Firestore data in place: the votes an
 * anonymous user cast are keyed on its uid and stay counted (no trigger runs
 * on account deletion), there is nothing to copy to the permanent account.
 *
 * A failed delete does not block the sign-in: the anonymous account is only
 * left behind, the sign-in replaces it as the current user.
 */
export const resolveAnonymousUpgradeConflict = async (
    anonymousUser: Pick<User, 'isAnonymous' | 'delete'> | null,
    signInWithPermanentCredential: () => Promise<unknown>
): Promise<void> => {
    if (anonymousUser?.isAnonymous) {
        try {
            await anonymousUser.delete()
        } catch (error) {
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.warn('Could not delete the anonymous user', error)
        }
    }
    await signInWithPermanentCredential()
}
