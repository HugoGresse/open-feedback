import { describe, expect, test } from 'vitest'
import { signInErrorKey } from './authErrorMessage'

describe('signInErrorKey', () => {
    test.each([
        ['auth/wrong-password', 'wrongPassword'],
        ['auth/invalid-credential', 'wrongPassword'],
        ['auth/email-already-in-use', 'emailInUse'],
        ['auth/weak-password', 'weakPassword'],
        ['auth/account-exists-with-different-credential', 'otherProvider'],
        ['auth/invalid-verification-code', 'invalidCode'],
        ['auth/network-request-failed', 'network'],
    ])('maps %s', (code, key) => {
        expect(signInErrorKey({ code })).toBe(key)
    })

    test.each([
        'auth/popup-closed-by-user',
        'auth/cancelled-popup-request',
        'auth/user-cancelled',
    ])('stays silent when the user cancels (%s)', (code) => {
        expect(signInErrorKey({ code })).toBeNull()
    })

    test.each([
        ['an unknown code', { code: 'auth/internal-error' }],
        ['an error without code', new Error('boom')],
        ['a non-string code', { code: 42 }],
        ['nothing', undefined],
    ])('falls back to unknown for %s', (_, error) => {
        expect(signInErrorKey(error)).toBe('unknown')
    })
})
