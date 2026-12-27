import { describe, expect, it } from 'vitest'
import {
    getScaleResult,
    isScaleCounts,
    isScaleValue,
    type ScaleSettings,
    toScaleColumns,
} from './scaleVotes'

describe('isScaleCounts', () => {
    it.each([
        ['counts', { 1: 3, na: 0 }, true],
        ['comments', { c1: { text: 'Hello' } }, false],
        ['only deleted comments', { c1: {} }, false],
        ['no comment', {}, false],
        ['the count of a boolean item', 4, false],
        ['nothing', undefined, false],
        ['null', null, false],
    ])('%s', (_, votes, expected) => {
        expect(isScaleCounts(votes)).toBe(expected)
    })
})

describe('isScaleValue', () => {
    it.each([1, 7, 'na'])('accepts %s', (value) => {
        expect(isScaleValue(value)).toBe(true)
    })
    it.each([0, 8, 2.5, '3', null, undefined])('refuses %s', (value) => {
        expect(isScaleValue(value)).toBe(false)
    })
})

describe('getScaleResult', () => {
    it('counts the steps, and leaves "not applicable" out of the result', () => {
        expect(getScaleResult({ 2: 1, 3: 2, 5: 1, na: 9 }, 5)).toEqual({
            counts: [0, 1, 2, 0, 1],
            notApplicable: 9,
            total: 4,
            average: 3.25,
            middleShare: 0.5,
        })
    })

    it('ignores the steps the scale does not have, and negative counts', () => {
        expect(getScaleResult({ 1: -1, 3: 2, 7: 100 }, 3)).toMatchObject({
            counts: [0, 0, 2],
            total: 2,
            average: 3,
        })
    })

    it.each([undefined, 12, { c1: { text: 'Hello' } }])(
        'has no result for %j',
        (votes) => {
            expect(getScaleResult(votes, 3)).toEqual({
                counts: [0, 0, 0],
                notApplicable: 0,
                total: 0,
                average: null,
                middleShare: null,
            })
        }
    )
})

describe('toScaleColumns', () => {
    const rating: ScaleSettings = {
        labels: ['Bad', 'OK', 'Good'],
        best: 'high',
    }

    it('gives the average of a rating, then the count of each step', () => {
        expect(toScaleColumns('Talk', rating, { 1: 1, 3: 2, na: 4 })).toEqual([
            ['Talk (average)', 2.33],
            ['Talk: 1 Bad', 1],
            ['Talk: 2 OK', 0],
            ['Talk: 3 Good', 2],
        ])
    })

    it('gives the share of the middle step when it is the best one', () => {
        const pace: ScaleSettings = {
            labels: ['Slow', 'Right', 'Fast'],
            best: 'middle',
            notApplicable: true,
        }
        expect(toScaleColumns('Pace', pace, { 1: 1, 2: 2, na: 4 })).toEqual([
            ['Pace (% Right)', 66.7],
            ['Pace: 1 Slow', 1],
            ['Pace: 2 Right', 2],
            ['Pace: 3 Fast', 0],
            ['Pace: N/A', 4],
        ])
    })

    it('has the same columns without votes', () => {
        const columns = toScaleColumns('Talk', rating, undefined)
        expect(columns[0]).toEqual(['Talk (average)', null])
        expect(columns).toHaveLength(4)
    })
})
