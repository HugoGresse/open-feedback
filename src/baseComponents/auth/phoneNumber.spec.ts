import { describe, expect, test } from 'vitest'
import { toE164 } from './phoneNumber'

describe('toE164', () => {
    test.each([
        ['+33612345678', '+33612345678'],
        ['+33 6 12 34 56 78', '+33612345678'],
        ['0033 6-12-34-56-78', '+33612345678'],
        ['+1 (650) 555-1234', '+16505551234'],
        ['  +44 20 7946 0958 ', '+442079460958'],
        ['+33 (0)6 12 34 56 78', '+33612345678'],
        ['+49 171/1234567', '+491711234567'],
        ['+12345678901234', '+12345678901234'],
    ])('reads %s', (input, expected) => {
        expect(toE164(input)).toBe(expected)
    })

    test.each([
        ['without a country code', '06 12 34 56 78'],
        ['empty', ''],
        ['with letters', '+33 6 12 AB 56 78'],
        ['too short', '+33 61'],
        ['too long', '+123456789012345678'],
        ['with 16 digits', '+1234567890123456'],
        ['with a zero country code', '+0 612345678'],
    ])('rejects a number %s', (_, input) => {
        expect(toE164(input)).toBeNull()
    })
})
