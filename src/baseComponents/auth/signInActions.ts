import {
    type ApplicationVerifier,
    createUserWithEmailAndPassword,
    EmailAuthProvider,
    GithubAuthProvider,
    GoogleAuthProvider,
    linkWithCredential,
    linkWithPhoneNumber,
    linkWithPopup,
    PhoneAuthProvider,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithEmailAndPassword,
    signInWithPhoneNumber,
    signInWithPopup,
    updateProfile,
    type AuthError,
    type User,
} from 'firebase/auth'
import { authProvider, functions } from '../../firebase.ts'
import { resolveAnonymousUpgradeConflict } from '../../utils/auth/resolveAnonymousUpgradeConflict.ts'
import { upgradeAnonymousUser } from './upgradeAnonymousUser.ts'

const currentAnonymousUser = () => {
    const user = authProvider.currentUser
    return user?.isAnonymous ? user : null
}

const deleteAnonymousAccount = (idToken: string) =>
    functions.deleteAnonymousUser({ idToken })

const signInWithOAuth = async (
    provider: GoogleAuthProvider | GithubAuthProvider,
    credentialFromError: (
        error: AuthError
    ) => ReturnType<typeof GoogleAuthProvider.credentialFromError>
): Promise<User> => {
    const anonymousUser = currentAnonymousUser()
    if (!anonymousUser) {
        return (await signInWithPopup(authProvider, provider)).user
    }
    return upgradeAnonymousUser({
        anonymousUser,
        link: () => linkWithPopup(anonymousUser, provider),
        conflictCredential: (error) => credentialFromError(error as AuthError),
        signInWithCredential: (credential) =>
            signInWithCredential(authProvider, credential),
        deleteAnonymousAccount,
    })
}

export const signInWithGoogle = () =>
    signInWithOAuth(
        new GoogleAuthProvider(),
        GoogleAuthProvider.credentialFromError
    )

export const signInWithGithub = () =>
    signInWithOAuth(
        new GithubAuthProvider(),
        GithubAuthProvider.credentialFromError
    )

/**
 * Signs in an existing email account. An anonymous user cannot be linked to
 * it (the email is taken): the account signs in, then the anonymous account
 * is deleted. A wrong password fails the sign-in before anything is deleted.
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
    await updateProfile(user, { displayName })
    return user
}

export const sendPasswordReset = (email: string) =>
    sendPasswordResetEmail(authProvider, email)

/** Checks the code sent by SMS and signs in */
export type PhoneCodeCheck = (code: string) => Promise<User>

/** Sends the code by SMS, returns the step that checks it */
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
    return (code) =>
        upgradeAnonymousUser({
            anonymousUser,
            link: () => confirmation.confirm(code),
            conflictCredential: (error) =>
                PhoneAuthProvider.credentialFromError(error as AuthError),
            signInWithCredential: (credential) =>
                signInWithCredential(authProvider, credential),
            deleteAnonymousAccount,
        })
}
