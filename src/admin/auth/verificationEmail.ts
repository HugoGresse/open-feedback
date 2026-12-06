import type { User } from 'firebase/auth'

type VerificationCandidate = Pick<
    User,
    'uid' | 'isAnonymous' | 'email' | 'emailVerified' | 'phoneNumber'
>

/**
 * Whether the admin should send a verification email to `user`: an email
 * account not verified yet, that was not sent one already. Anonymous and
 * phone users have no email to verify.
 *
 * onAuthStateChanged fires again for the same user (one call per listener,
 * StrictMode mounts effects twice, the listener is attached again when the
 * component re-renders), so the caller keeps the uids already sent to.
 */
export const shouldSendVerificationEmail = (
    user: VerificationCandidate | null,
    alreadySentTo: ReadonlySet<string>
): user is VerificationCandidate =>
    !!user &&
    !user.isAnonymous &&
    !!user.email &&
    !user.emailVerified &&
    !user.phoneNumber &&
    !alreadySentTo.has(user.uid)
