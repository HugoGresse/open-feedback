import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { deleteApp, initializeApp } from 'firebase/app'
import {
    type Auth,
    connectAuthEmulator,
    createUserWithEmailAndPassword,
    GithubAuthProvider,
    GoogleAuthProvider,
    getAuth,
    linkWithCredential,
    type OAuthCredential,
    signInAnonymously,
    signInWithCredential,
    signInWithEmailAndPassword,
    signOut,
    type User,
} from 'firebase/auth'
import {
    type PendingLink,
    pendingLinkFromError,
    signInAndLink,
} from './accountLinking'
import { upgradeAnonymousUser } from './upgradeAnonymousUser'
import {
    readLastSignInMethod,
    rememberSignInMethod,
    watchSignInMethod,
} from './lastSignInMethod'

// One file for every spec on the Auth emulator: each test deletes all its
// accounts, files running at the same time would delete each other's.
// Against the Auth emulator, as `npm test` runs it: the popups are replaced
// by the credentials they return, the emulator accepts fake ones (claims as
// JSON). GitHub does not vouch for the email, so the emulator, like Firebase,
// refuses it for an email that has an account
// (auth/account-exists-with-different-credential).
const projectId = process.env.GCLOUD_PROJECT
const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
if (!projectId || !emulatorHost) {
    throw new Error('Run with `npm test`: the Auth emulator is not running.')
}

const app = initializeApp(
    { apiKey: 'fake-api-key', projectId },
    'account-linking-spec'
)
const auth: Auth = getAuth(app)
connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true })

// Each test starts signed out, with no account
beforeEach(async () => {
    await signOut(auth)
    const response = await fetch(
        `http://${emulatorHost}/emulator/v1/projects/${projectId}/accounts`,
        { method: 'DELETE' }
    )
    expect(response.ok).toBe(true)
})

afterAll(async () => {
    await deleteApp(app)
})

const email = 'ada@example.com'
const password = 'correct horse battery'

const googleCredential = (sub: string, accountEmail: string) =>
    GoogleAuthProvider.credential(
        JSON.stringify({ sub, email: accountEmail, email_verified: true })
    )
// GitHub gives an access token, the emulator reads it as claims too
const githubCredential = (sub: string, accountEmail: string) =>
    GithubAuthProvider.credential(JSON.stringify({ sub, email: accountEmail }))

const providerIds = () =>
    auth.currentUser?.providerData.map((info) => info.providerId).sort()

/** Signs in with GitHub, which fails: the pending link of the error */
const githubConflict = async (
    signInWithGithub: () => Promise<unknown> = () =>
        signInWithCredential(auth, githubCredential('gh-ada', email))
): Promise<PendingLink> => {
    const error = await signInWithGithub().then(
        () => null,
        (caught: unknown) => caught
    )
    expect(error).toMatchObject({
        code: 'auth/account-exists-with-different-credential',
    })
    const pending = pendingLinkFromError(error, 'github.com')
    expect(pending).toMatchObject({ email, providerId: 'github.com' })
    return pending as PendingLink
}

/** GitHub now signs in to the account the pending link was added to */
const expectGithubSignsInTo = async (uid: string) => {
    await signOut(auth)
    const { user } = await signInWithCredential(
        auth,
        githubCredential('gh-ada', email)
    )
    expect(user.uid).toBe(uid)
}

describe('account linking, Auth emulator', () => {
    test('Google, then GitHub: GitHub is added to the Google account', async () => {
        const { user: googleUser } = await signInWithCredential(
            auth,
            googleCredential('google-ada', email)
        )
        await signOut(auth)

        const pending = await githubConflict()
        const result = await signInAndLink(pending, async () => {
            return (
                await signInWithCredential(
                    auth,
                    googleCredential('google-ada', email)
                )
            ).user
        })

        expect(result).toMatchObject({
            status: 'linked',
            user: { uid: googleUser.uid },
        })
        expect(providerIds()).toEqual(['github.com', 'google.com'])
        await expectGithubSignsInTo(googleUser.uid)
    })

    test('email, then GitHub: GitHub is added to the email account', async () => {
        const { user: emailUser } = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        )
        await signOut(auth)

        const pending = await githubConflict()
        const result = await signInAndLink(
            pending,
            async () =>
                (await signInWithEmailAndPassword(auth, email, password)).user
        )

        expect(result).toMatchObject({
            status: 'linked',
            user: { uid: emailUser.uid },
        })
        expect(providerIds()).toEqual(['github.com', 'password'])
        await expectGithubSignsInTo(emailUser.uid)
    })

    test('another account signed in: nothing linked, it stays signed in', async () => {
        await createUserWithEmailAndPassword(auth, email, password)
        await signOut(auth)
        const pending = await githubConflict()

        const result = await signInAndLink(pending, async () => {
            return (
                await signInWithCredential(
                    auth,
                    googleCredential('google-bob', 'bob@example.com')
                )
            ).user
        })

        expect(result?.status).toBe('wrongAccount')
        expect(auth.currentUser?.email).toBe('bob@example.com')
        expect(providerIds()).toEqual(['google.com'])
        // GitHub still fails for Ada's account
        await signOut(auth)
        await githubConflict()
    })

    test('a wrong password fails the sign-in, nothing is linked', async () => {
        await createUserWithEmailAndPassword(auth, email, password)
        await signOut(auth)
        const pending = await githubConflict()

        await expect(
            signInAndLink(
                pending,
                async () =>
                    (
                        await signInWithEmailAndPassword(
                            auth,
                            email,
                            'wrong password'
                        )
                    ).user
            )
        ).rejects.toMatchObject({ code: 'auth/wrong-password' })
        expect(auth.currentUser).toBeNull()
    })

    test('anonymous user, GitHub then Google: the pending link survives the upgrade', async () => {
        const { user: googleUser } = await signInWithCredential(
            auth,
            googleCredential('google-ada', email)
        )
        await signOut(auth)
        const { user: anonymousUser } = await signInAnonymously(auth)
        const deleteAnonymousAccount = vi.fn(async () => undefined)
        const upgrade = (credential: OAuthCredential) =>
            upgradeAnonymousUser({
                anonymousUser,
                link: () => linkWithCredential(anonymousUser, credential),
                conflictCredential: () => credential,
                signInWithCredential: (conflict: OAuthCredential) =>
                    signInWithCredential(auth, conflict),
                deleteAnonymousAccount,
            })

        // The existing account does not take GitHub: the anonymous user is
        // still signed in, not deleted
        const pending = await githubConflict(() =>
            upgrade(githubCredential('gh-ada', email))
        )
        expect(auth.currentUser?.uid).toBe(anonymousUser.uid)
        expect(deleteAnonymousAccount).not.toHaveBeenCalled()

        const result = await signInAndLink(pending, () =>
            upgrade(googleCredential('google-ada', email))
        )

        expect(result).toMatchObject({
            status: 'linked',
            user: { uid: googleUser.uid },
        })
        expect(deleteAnonymousAccount).toHaveBeenCalledOnce()
        expect(providerIds()).toEqual(['github.com', 'google.com'])
    })
})

describe('last sign-in method, Auth emulator', () => {
    const memoryStorage = () => {
        const values = new Map<string, string>()
        return {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => {
                values.set(key, value)
            },
        } as Storage
    }

    test('the ID token names the method of each sign-in', async () => {
        const storage = memoryStorage()
        const remember = async (signIn: () => Promise<{ user: User }>) =>
            rememberSignInMethod((await signIn()).user, storage)

        expect(
            await remember(() =>
                signInWithCredential(
                    auth,
                    googleCredential('google-ada', email)
                )
            )
        ).toBe('google')
        expect(readLastSignInMethod(storage)).toBe('google')

        expect(
            await remember(() =>
                signInWithCredential(
                    auth,
                    githubCredential('gh-bob', 'bob@example.com')
                )
            )
        ).toBe('github')
        expect(
            await remember(() =>
                createUserWithEmailAndPassword(
                    auth,
                    'eve@example.com',
                    password
                )
            )
        ).toBe('email')
        expect(
            await remember(() =>
                signInWithEmailAndPassword(auth, 'eve@example.com', password)
            )
        ).toBe('email')

        // Anonymous is not a button: the last one stays
        expect(await remember(() => signInAnonymously(auth))).toBeNull()
        expect(readLastSignInMethod(storage)).toBe('email')
    })

    test('an anonymous user upgraded with Google: Google', async () => {
        const storage = memoryStorage()
        const { user: anonymousUser } = await signInAnonymously(auth)
        const { user } = await linkWithCredential(
            anonymousUser,
            googleCredential('google-ada', email)
        )

        expect(user.uid).toBe(anonymousUser.uid)
        expect(await rememberSignInMethod(user, storage)).toBe('google')
    })

    // The token after a link names the linked provider: the one the user
    // chose first, which now signs in directly
    test('signed in with email to link GitHub: GitHub', async () => {
        const storage = memoryStorage()
        await createUserWithEmailAndPassword(auth, email, password)
        await signOut(auth)
        const pending = await githubConflict()
        const result = await signInAndLink(
            pending,
            async () =>
                (await signInWithEmailAndPassword(auth, email, password)).user
        )

        expect(result?.status).toBe('linked')
        expect(
            result?.status === 'linked' &&
                (await rememberSignInMethod(result.user, storage))
        ).toBe('github')
    })

    test('watchSignInMethod remembers each sign-in, a link included', async () => {
        const storage = memoryStorage()
        const stopWatching = watchSignInMethod(auth, storage)
        try {
            await signInWithCredential(
                auth,
                githubCredential('gh-bob', 'bob@example.com')
            )
            await vi.waitFor(() =>
                expect(readLastSignInMethod(storage)).toBe('github')
            )

            // Same uid, new token: no auth state change, still remembered
            await signOut(auth)
            const { user: anonymousUser } = await signInAnonymously(auth)
            await linkWithCredential(
                anonymousUser,
                googleCredential('google-ada', email)
            )
            await vi.waitFor(() =>
                expect(readLastSignInMethod(storage)).toBe('google')
            )
        } finally {
            stopWatching()
        }
    })
})
