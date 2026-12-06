import { describe, expect, test, vi } from 'vitest'
import { resolveAnonymousUpgradeConflict } from './resolveAnonymousUpgradeConflict'

const recordCalls = () => {
    const calls: string[] = []
    const signIn = vi.fn(async () => {
        calls.push('signIn')
    })
    const user = (isAnonymous: boolean, deleteFails = false) => ({
        isAnonymous,
        delete: vi.fn(async () => {
            calls.push('delete')
            if (deleteFails) {
                throw new Error('auth/requires-recent-login')
            }
        }),
    })
    return { calls, signIn, user }
}

describe('resolveAnonymousUpgradeConflict', () => {
    test('deletes the anonymous user before signing in', async () => {
        const { calls, signIn, user } = recordCalls()

        await resolveAnonymousUpgradeConflict(user(true), signIn)

        // delete() signs out the current user: after the sign-in it would
        // sign out the account that just signed in
        expect(calls).toEqual(['delete', 'signIn'])
    })

    test('signs in even when the anonymous user cannot be deleted', async () => {
        const { calls, signIn, user } = recordCalls()
        vi.spyOn(console, 'warn').mockImplementation(() => undefined)

        await resolveAnonymousUpgradeConflict(user(true, true), signIn)

        expect(calls).toEqual(['delete', 'signIn'])
    })

    test('never deletes a permanent user', async () => {
        const { calls, signIn, user } = recordCalls()

        await resolveAnonymousUpgradeConflict(user(false), signIn)

        expect(calls).toEqual(['signIn'])
    })

    test('signs in when nobody is signed in', async () => {
        const { calls, signIn } = recordCalls()

        await resolveAnonymousUpgradeConflict(null, signIn)

        expect(calls).toEqual(['signIn'])
    })

    test('rejects with the sign-in error', async () => {
        const error = new Error('auth/user-disabled')

        await expect(
            resolveAnonymousUpgradeConflict(null, () => Promise.reject(error))
        ).rejects.toBe(error)
    })
})
