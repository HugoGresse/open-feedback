import { describe, expect, test } from 'vitest'
import { getListStatus } from './getListStatus'

const emptyList = {
    isLoading: false,
    isLoaded: true,
    hasError: false,
    totalCount: 0,
    visibleCount: 0,
}
const neverLoaded = { ...emptyList, isLoaded: false }

describe('getListStatus', () => {
    test('is empty only once loaded', () => {
        expect(getListStatus({ ...neverLoaded, isLoading: true })).toBe(
            'loading'
        )
        expect(getListStatus(neverLoaded)).toBe('loading')
        expect(getListStatus(emptyList)).toBe('empty')
    })

    test('does not take a failed load for an empty list', () => {
        expect(getListStatus({ ...neverLoaded, hasError: true })).toBe('error')
        expect(getListStatus({ ...emptyList, hasError: true })).toBe('error')
    })

    test('waits for a new load over the outcome of the previous one', () => {
        const reloading = { ...emptyList, isLoading: true }
        expect(getListStatus(reloading)).toBe('loading')
        expect(getListStatus({ ...reloading, hasError: true })).toBe('loading')
        expect(
            getListStatus({ ...reloading, isLoaded: false, hasError: true })
        ).toBe('loading')
    })

    test('tells a filter without match from an empty list', () => {
        expect(getListStatus({ ...emptyList, totalCount: 2 })).toBe('noMatch')
    })

    test('keeps showing the loaded items during a refresh, even failed', () => {
        const items = { ...emptyList, totalCount: 2, visibleCount: 1 }
        expect(getListStatus({ ...items, isLoading: true })).toBe('filled')
        expect(getListStatus({ ...items, hasError: true })).toBe('filled')
    })

    test('does not hide a failed load behind an item added since', () => {
        expect(
            getListStatus({
                ...neverLoaded,
                hasError: true,
                totalCount: 1,
                visibleCount: 1,
            })
        ).toBe('error')
    })
})
