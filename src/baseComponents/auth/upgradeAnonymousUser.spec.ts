import { afterEach, describe, expect, test, vi } from 'vitest'
import type { User } from 'firebase/auth'
import { upgradeAnonymousUser } from './upgradeAnonymousUser'

const anonymous = {
    uid: 'anon',
    isAnonymous: true,
    getIdToken: async () => 'anon-token',
} as unknown as User
// What a successful link resolves with: the same uid, no longer anonymous
const linked = { uid: 'anon', isAnonymous: false } as User
const existing = { uid: 'existing' } as User

const setup = (linkError?: { code: string }) => ({
    link: vi.fn(async () => {
        if (linkError) {
            throw linkError
        }
        return { user: linked }
    }),
    conflictCredential: vi.fn((_error: unknown): string | null => 'credential'),
    signInWithCredential: vi.fn(async () => ({ user: existing })),
    deleteAnonymousAccount: vi.fn(async () => undefined),
})

describe('upgradeAnonymousUser', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    test('links a new account to the anonymous user', async () => {
        const steps = setup()

        const user = await upgradeAnonymousUser({
            anonymousUser: anonymous,
            ...steps,
        })

        expect(user).toBe(linked)
        expect(steps.signInWithCredential).not.toHaveBeenCalled()
        expect(steps.deleteAnonymousAccount).not.toHaveBeenCalled()
    })

    test.each([
        'auth/credential-already-in-use',
        'auth/email-already-in-use',
        'auth/account-exists-with-different-credential',
    ])('signs in the existing account on %s', async (code) => {
        const linkError = { code }
        const steps = setup(linkError)

        const user = await upgradeAnonymousUser({
            anonymousUser: anonymous,
            ...steps,
        })

        expect(user).toBe(existing)
        expect(steps.conflictCredential).toHaveBeenCalledWith(linkError)
        expect(steps.signInWithCredential).toHaveBeenCalledWith('credential')
        expect(steps.deleteAnonymousAccount).toHaveBeenCalledWith('anon-token')
    })

    test('rethrows other link errors', async () => {
        const error = { code: 'auth/popup-closed-by-user' }
        const steps = setup(error)

        await expect(
            upgradeAnonymousUser({ anonymousUser: anonymous, ...steps })
        ).rejects.toBe(error)
        expect(steps.conflictCredential).not.toHaveBeenCalled()
    })

    test('rethrows a conflict without credential', async () => {
        const error = { code: 'auth/credential-already-in-use' }
        const steps = setup(error)
        steps.conflictCredential.mockReturnValue(null)

        await expect(
            upgradeAnonymousUser({ anonymousUser: anonymous, ...steps })
        ).rejects.toBe(error)
        expect(steps.signInWithCredential).not.toHaveBeenCalled()
        expect(steps.deleteAnonymousAccount).not.toHaveBeenCalled()
    })
})
