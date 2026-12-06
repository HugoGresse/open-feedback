import { describe, expect, test } from 'vitest'
import { isEmailAddress } from './emailAddress'

describe('isEmailAddress', () => {
    test.each(['ada@example.com', 'a.b+c@sub.example.co.uk'])(
        'accepts %s',
        (input) => {
            expect(isEmailAddress(input)).toBe(true)
        }
    )

    test.each([
        ['empty', ''],
        ['without @', 'ada.example.com'],
        ['without domain dot', 'ada@example'],
        ['with a space', 'ada lovelace@example.com'],
        ['with two @', 'ada@@example.com'],
    ])('rejects an address %s', (_, input) => {
        expect(isEmailAddress(input)).toBe(false)
    })
})
