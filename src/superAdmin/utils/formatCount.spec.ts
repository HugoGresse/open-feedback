import { describe, expect, test } from 'vitest'
import { formatCount } from './formatCount'

describe('formatCount', () => {
    test('is empty while the count is loading', () => {
        expect(formatCount(undefined)).toBe('')
    })

    test('shows • when the count failed', () => {
        expect(formatCount(null)).toBe('•')
    })

    test('shows 0 and other counts as numbers', () => {
        expect(formatCount(0)).toBe('0')
        expect(formatCount(1500)).toBe((1500).toLocaleString())
    })
})
