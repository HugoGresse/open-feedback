import { describe, expect, test } from 'vitest'
import { errorCode, signInErrorKey } from './authErrorMessage'

describe('errorCode', () => {
    test.each([
        [
            'a Firebase error',
            { code: 'auth/user-disabled' },
            'auth/user-disabled',
        ],
        ['an error without code', new Error('boom'), undefined],
        ['a non-string code', { code: 42 }, undefined],
        ['null', null, undefined],
        ['a string', 'auth/user-disabled', undefined],
    ])('reads %s', (_, error, code) => {
        expect(errorCode(error)).toBe(code)
    })
})

describe('signInErrorKey', () => {
    test.each([
        ['auth/wrong-password', 'wrongPassword'],
        ['auth/missing-password', 'missingPassword'],
        ['auth/email-already-in-use', 'emailInUse'],
        ['auth/weak-password', 'weakPassword'],
        ['auth/password-does-not-meet-requirements', 'weakPassword'],
        ['auth/account-exists-with-different-credential', 'otherProvider'],
        ['auth/invalid-verification-code', 'invalidCode'],
        ['auth/captcha-check-failed', 'captchaFailed'],
        ['auth/network-request-failed', 'network'],
    ])('maps %s', (code, key) => {
        expect(signInErrorKey({ code })).toBe(key)
    })

    test.each(['auth/invalid-credential', 'auth/invalid-login-credentials'])(
        'reads %s as a wrong password only for a password sign-in',
        (code) => {
            expect(signInErrorKey({ code }, { password: true })).toBe(
                'wrongPassword'
            )
            expect(signInErrorKey({ code })).toBe('unknown')
        }
    )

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
        ['nothing', undefined],
    ])('falls back to unknown for %s', (_, error) => {
        expect(signInErrorKey(error)).toBe('unknown')
    })
})
