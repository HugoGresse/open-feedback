import { describe, expect, test } from 'vitest'
import { shouldSendVerificationEmail } from './verificationEmail'

const unverified = {
    uid: 'u1',
    isAnonymous: false,
    email: 'ada@example.com',
    emailVerified: false,
    phoneNumber: null,
}

describe('shouldSendVerificationEmail', () => {
    test('sends to an unverified email user', () => {
        expect(shouldSendVerificationEmail(unverified, new Set())).toBe(true)
    })

    test('sends once per user', () => {
        expect(shouldSendVerificationEmail(unverified, new Set(['u1']))).toBe(
            false
        )
        expect(
            shouldSendVerificationEmail(
                { ...unverified, uid: 'u2' },
                new Set(['u1'])
            )
        ).toBe(true)
    })

    test.each([
        ['nobody is signed in', null],
        ['the email is verified', { ...unverified, emailVerified: true }],
        ['the user signed in by phone', { ...unverified, phoneNumber: '+33' }],
        [
            'the user is anonymous',
            { ...unverified, isAnonymous: true, email: null },
        ],
        ['the user has no email', { ...unverified, email: null }],
    ])('skips when %s', (_, user) => {
        expect(shouldSendVerificationEmail(user, new Set())).toBe(false)
    })
})
