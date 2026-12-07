import { afterEach, describe, expect, test, vi } from 'vitest'
import { resolveAnonymousUpgradeConflict } from './resolveAnonymousUpgradeConflict'

// Each step records when it finishes, after a tick: a step that is started
// but not awaited would be recorded out of order
const recordSteps = () => {
    const steps: string[] = []
    const step =
        <T>(name: string, result: T, fails = false) =>
        async () => {
            await Promise.resolve()
            steps.push(name)
            if (fails) {
                throw new Error(`${name} failed`)
            }
            return result
        }
    return { steps, step }
}

const anonymousUser = (getIdToken: () => Promise<string>) => ({
    isAnonymous: true,
    getIdToken,
})

describe('resolveAnonymousUpgradeConflict', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    test('signs in, then deletes the anonymous account from its token', async () => {
        const { steps, step } = recordSteps()
        const deleteAccount = vi.fn(step('delete', undefined))

        const result = await resolveAnonymousUpgradeConflict(
            anonymousUser(step('token', 'anon-token')),
            step('signIn', 'credential'),
            deleteAccount
        )

        expect(result).toBe('credential')
        expect(steps).toEqual(['token', 'signIn', 'delete'])
        expect(deleteAccount).toHaveBeenCalledWith('anon-token')
    })

    test('keeps the anonymous account when the sign-in fails', async () => {
        const { step } = recordSteps()
        const deleteAccount = vi.fn(step('delete', undefined))

        await expect(
            resolveAnonymousUpgradeConflict(
                anonymousUser(step('token', 'anon-token')),
                step('signIn', undefined, true),
                deleteAccount
            )
        ).rejects.toThrow('signIn failed')

        expect(deleteAccount).not.toHaveBeenCalled()
    })

    test('stays signed in when the cleanup fails', async () => {
        const { step } = recordSteps()
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

        await expect(
            resolveAnonymousUpgradeConflict(
                anonymousUser(step('token', 'anon-token')),
                step('signIn', 'credential'),
                step('delete', undefined, true)
            )
        ).resolves.toBe('credential')

        expect(warn).toHaveBeenCalledWith(
            'Could not delete the anonymous user',
            expect.any(Error)
        )
    })

    test('signs in without cleanup when the token cannot be read', async () => {
        const { step } = recordSteps()
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const deleteAccount = vi.fn(step('delete', undefined))

        await expect(
            resolveAnonymousUpgradeConflict(
                anonymousUser(step('token', '', true)),
                step('signIn', 'credential'),
                deleteAccount
            )
        ).resolves.toBe('credential')

        expect(deleteAccount).not.toHaveBeenCalled()
        expect(warn).toHaveBeenCalledOnce()
    })

    test.each([
        ['a permanent user', { isAnonymous: false, getIdToken: vi.fn() }],
        ['nobody', null],
    ])('only signs in for %s', async (_, user) => {
        const { steps, step } = recordSteps()
        const deleteAccount = vi.fn(step('delete', undefined))

        await resolveAnonymousUpgradeConflict(
            user,
            step('signIn', 'credential'),
            deleteAccount
        )

        expect(steps).toEqual(['signIn'])
        expect(deleteAccount).not.toHaveBeenCalled()
        if (user) {
            expect(user.getIdToken).not.toHaveBeenCalled()
        }
    })
})
