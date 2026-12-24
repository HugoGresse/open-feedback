import { describe, expect, test } from 'vitest'
import { getListStatus } from './getListStatus'

const emptyList = {
    isLoaded: true,
    hasError: false,
    totalCount: 0,
    visibleCount: 0,
}

describe('getListStatus', () => {
    test('is empty only once loaded', () => {
        expect(getListStatus({ ...emptyList, isLoaded: false })).toBe('loading')
        expect(getListStatus(emptyList)).toBe('empty')
    })

    test('does not take a failed load for an empty list', () => {
        expect(
            getListStatus({ ...emptyList, isLoaded: false, hasError: true })
        ).toBe('error')
        expect(getListStatus({ ...emptyList, hasError: true })).toBe('error')
    })

    test('tells a filter without match from an empty list', () => {
        expect(getListStatus({ ...emptyList, totalCount: 2 })).toBe('noMatch')
    })

    test('keeps showing the items when a refresh fails', () => {
        expect(
            getListStatus({
                isLoaded: true,
                hasError: true,
                totalCount: 2,
                visibleCount: 1,
            })
        ).toBe('filled')
    })
})
