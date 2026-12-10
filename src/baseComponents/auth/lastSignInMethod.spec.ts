import { afterEach, describe, expect, test, vi } from 'vitest'
import type { User } from 'firebase/auth'
import {
    readLastSignInMethod,
    rememberSignInMethod,
    signInMethodOf,
} from './lastSignInMethod'

afterEach(() => {
    vi.restoreAllMocks()
})

const memoryStorage = (initial: Record<string, string> = {}) => {
    const values = new Map(Object.entries(initial))
    return {
        values,
        storage: {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => {
                values.set(key, value)
            },
        } as Storage,
    }
}

const userSignedInWith = (signInProvider: string | null) =>
    ({
        getIdTokenResult: async () => ({ signInProvider }),
    }) as unknown as User

describe('signInMethodOf', () => {
    test.each([
        ['google.com', 'google'],
        ['github.com', 'github'],
        ['password', 'email'],
        ['phone', 'phone'],
        ['anonymous', null],
        ['custom', null],
        ['toString', null],
        [null, null],
        [undefined, null],
    ])('%s → %s', (providerId, method) => {
        expect(signInMethodOf(providerId)).toBe(method)
    })
})

describe('readLastSignInMethod', () => {
    test('nothing stored: none', () => {
        expect(readLastSignInMethod(memoryStorage().storage)).toBeNull()
    })

    test('a stored method', () => {
        const { storage } = memoryStorage({
            'openfeedback.lastSignInMethod': 'github',
        })
        expect(readLastSignInMethod(storage)).toBe('github')
    })

    test('an unknown value: none', () => {
        const { storage } = memoryStorage({
            'openfeedback.lastSignInMethod': 'twitter',
        })
        expect(readLastSignInMethod(storage)).toBeNull()
    })

    test('no storage, or storage that throws: none', () => {
        expect(readLastSignInMethod(null)).toBeNull()
        const blocked = {
            getItem: () => {
                throw new Error('SecurityError')
            },
        } as unknown as Storage
        expect(readLastSignInMethod(blocked)).toBeNull()
    })
})

describe('rememberSignInMethod', () => {
    test('stores the method the ID token names', async () => {
        const { storage, values } = memoryStorage()
        await expect(
            rememberSignInMethod(userSignedInWith('password'), storage)
        ).resolves.toBe('email')
        expect(values.get('openfeedback.lastSignInMethod')).toBe('email')
    })

    test('keeps the last method for an anonymous sign-in', async () => {
        const { storage, values } = memoryStorage({
            'openfeedback.lastSignInMethod': 'google',
        })
        await expect(
            rememberSignInMethod(userSignedInWith('anonymous'), storage)
        ).resolves.toBeNull()
        expect(values.get('openfeedback.lastSignInMethod')).toBe('google')
    })

    test('a token or storage error is logged, not thrown', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const failing = {
            getIdTokenResult: async () => {
                throw new Error('network')
            },
        } as unknown as User
        await expect(
            rememberSignInMethod(failing, memoryStorage().storage)
        ).resolves.toBeNull()
        const full = {
            setItem: () => {
                throw new Error('QuotaExceededError')
            },
        } as unknown as Storage
        await expect(
            rememberSignInMethod(userSignedInWith('github.com'), full)
        ).resolves.toBeNull()
        expect(warn).toHaveBeenCalledTimes(2)
    })
})
