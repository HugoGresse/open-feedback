import { describe, expect, test } from 'vitest'
import { getPage } from './getPage'

describe('getPage', () => {
    test('slices the items of the page', () => {
        expect(getPage(['a', 'b', 'c'], 2, 2)).toEqual({
            items: ['c'],
            page: 2,
            pageCount: 2,
        })
    })

    test('falls back on the last page once a filter shortens the list', () => {
        expect(getPage(['a'], 3, 2)).toEqual({
            items: ['a'],
            page: 1,
            pageCount: 1,
        })
    })

    test('has a first page without items', () => {
        expect(getPage([], 1, 2)).toEqual({ items: [], page: 1, pageCount: 0 })
    })
})
