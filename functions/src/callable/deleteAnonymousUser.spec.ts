import { describe, expect, it, vi } from 'vitest'
import { deleteAnonymousAccount } from './deleteAnonymousUser'

const fakeAuth = ({
    provider = 'anonymous',
    providerData = [] as unknown[],
    tokenValid = true,
} = {}) => ({
    verifyIdToken: vi.fn(async () => {
        if (!tokenValid) {
            throw new Error('auth/argument-error')
        }
        return { uid: 'anon1', firebase: { sign_in_provider: provider } }
    }),
    getUser: vi.fn(async () => ({ uid: 'anon1', providerData })),
    deleteUser: vi.fn(async () => undefined),
})

type FakeAuth = ReturnType<typeof fakeAuth>
const run = (auth: FakeAuth, idToken: unknown) =>
    deleteAnonymousAccount(
        auth as unknown as Parameters<typeof deleteAnonymousAccount>[0],
        idToken
    )

describe('deleteAnonymousAccount', () => {
    it('deletes the anonymous account of the token', async () => {
        const auth = fakeAuth()

        await expect(run(auth, 'token')).resolves.toBe('anon1')

        expect(auth.verifyIdToken).toHaveBeenCalledWith('token')
        expect(auth.deleteUser).toHaveBeenCalledWith('anon1')
    })

    it.each([
        ['missing', undefined],
        ['empty', ''],
        ['not a string', 42],
    ])('rejects a %s idToken', async (_, idToken) => {
        const auth = fakeAuth()

        await expect(run(auth, idToken)).rejects.toMatchObject({
            code: 'invalid-argument',
        })
        expect(auth.deleteUser).not.toHaveBeenCalled()
    })

    it('rejects an invalid token', async () => {
        const auth = fakeAuth({ tokenValid: false })

        await expect(run(auth, 'forged')).rejects.toMatchObject({
            code: 'unauthenticated',
        })
        expect(auth.deleteUser).not.toHaveBeenCalled()
    })

    it('never deletes an account signed in with a provider', async () => {
        const auth = fakeAuth({ provider: 'google.com' })

        await expect(run(auth, 'token')).rejects.toMatchObject({
            code: 'permission-denied',
        })
        expect(auth.deleteUser).not.toHaveBeenCalled()
    })

    it('never deletes an anonymous account upgraded since the token', async () => {
        const auth = fakeAuth({ providerData: [{ providerId: 'password' }] })

        await expect(run(auth, 'token')).rejects.toMatchObject({
            code: 'permission-denied',
        })
        expect(auth.deleteUser).not.toHaveBeenCalled()
    })
})
