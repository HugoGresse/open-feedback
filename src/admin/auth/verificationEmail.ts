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
 * The auth listener fires again for the same user (Login mounting again, a
 * remount after a hot reload), so the caller keeps the uids already sent to.
 */
export const shouldSendVerificationEmail = (
    user: VerificationCandidate | null,
    alreadySentTo: ReadonlySet<string>
): boolean =>
    !!user &&
    !user.isAnonymous &&
    !!user.email &&
    !user.emailVerified &&
    !user.phoneNumber &&
    !alreadySentTo.has(user.uid)
