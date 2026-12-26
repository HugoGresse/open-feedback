import { describe, expect, it } from 'vitest'
import { getDateMenuItems } from './dateMenuItems'

const dates = (count: number) =>
    Array.from({ length: count }, (_, i) => `day ${i + 1}`)

const menu = (count: number, selectedDate: string) =>
    getDateMenuItems(dates(count), selectedDate)
        .map((date) => date?.replace('day ', '') ?? '…')
        .join(' ')

describe('getDateMenuItems', () => {
    it('lists every date of a short event', () => {
        expect(menu(1, 'day 1')).toBe('1')
        expect(menu(9, 'day 5')).toBe('1 2 3 4 5 6 7 8 9')
    })

    it.each([
        ['day 1', '1 2 3 4 5 6 … 11 12'],
        ['day 5', '1 2 3 4 5 6 … 11 12'],
        ['day 6', '1 2 … 5 6 7 … 11 12'],
        ['day 7', '1 2 … 6 7 8 … 11 12'],
        ['day 8', '1 2 … 7 8 9 10 11 12'],
        ['day 12', '1 2 … 7 8 9 10 11 12'],
    ])('keeps both ends and the dates around %s', (selectedDate, expected) => {
        expect(menu(12, selectedDate)).toBe(expected)
    })

    it('starts from the first dates when the selected one has no talk', () => {
        expect(menu(12, 'unknown')).toBe('1 2 3 4 5 6 … 11 12')
    })
})
