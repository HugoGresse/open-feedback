import { describe, it, expect } from 'vitest'
import { normalizeEventData, parseEventJson } from './eventDataNormalization'

describe('normalizeEventData', () => {
    it('coerces numeric session and speaker ids to strings', () => {
        // Numeric ids are common in real exports; cast to feed bad input.
        const result = normalizeEventData({
            sessions: { 2: { id: 2, title: 'Talk', speakers: ['s1'] } },
            speakers: { s1: { id: 's1', name: 'Jane' } },
        } as never)

        expect(result.sessions?.['2'].id).toBe('2')
        expect(typeof result.sessions?.['2'].id).toBe('string')
        expect(result.speakers?.['s1'].id).toBe('s1')
    })

    it('keeps text and number entries in speakers and tags arrays, as strings', () => {
        const result = normalizeEventData({
            sessions: {
                t1: {
                    id: 't1',
                    speakers: ['s1', 42, null, 's2'],
                    tags: ['a', {}, 'b'],
                },
            },
            speakers: {},
        })

        expect(result.sessions?.['t1'].speakers).toEqual(['s1', '42', 's2'])
        expect(result.sessions?.['t1'].tags).toEqual(['a', 'b'])
    })

    it('tells a list of blanks, not filled, from an empty list', () => {
        const result = normalizeEventData({
            sessions: { t1: { id: 't1', speakers: [''], tags: [] } },
        })

        expect(result.sessions?.['t1'].speakers).toBeUndefined()
        expect(result.sessions?.['t1'].tags).toEqual([])
    })

    it.each([
        ['false', false],
        ['TRUE', true],
        [true, true],
        [undefined, undefined],
    ])('reads hideInFeedback %j as %j', (hideInFeedback, expected) => {
        const result = normalizeEventData({
            sessions: { t1: { id: 't1', hideInFeedback } },
        })

        expect(result.sessions?.['t1'].hideInFeedback).toBe(expected)
    })

    it('leaves non-array speakers/tags untouched', () => {
        const result = normalizeEventData({
            sessions: { t1: { id: 't1' } },
            speakers: {},
        })
        expect(result.sessions?.['t1'].speakers).toBeUndefined()
        expect(result.sessions?.['t1'].tags).toBeUndefined()
    })

    it('returns empty objects for missing sessions/speakers', () => {
        const result = normalizeEventData({})
        expect(result.sessions).toEqual({})
        expect(result.speakers).toEqual({})
    })
})

describe('parseEventJson', () => {
    it('returns null data and no error for empty input', () => {
        expect(parseEventJson('')).toEqual({
            data: null,
            error: null,
            problems: [],
        })
        expect(parseEventJson('   ')).toEqual({
            data: null,
            error: null,
            problems: [],
        })
    })

    it('returns an error for invalid JSON', () => {
        const { data, error } = parseEventJson('{ not json')
        expect(data).toBeNull()
        expect(error).toBeTruthy()
    })

    it('rejects JSON that is not an object', () => {
        expect(parseEventJson('[]').error).toBeTruthy()
        expect(parseEventJson('"hello"').error).toBeTruthy()
        expect(parseEventJson('42').error).toBeTruthy()
    })

    it('parses and normalizes a valid event object', () => {
        const { data, error } = parseEventJson(
            JSON.stringify({
                sessions: { 1: { id: 1, title: 'Hi', speakers: ['s1'] } },
                speakers: { s1: { id: 's1', name: 'Jane' } },
            })
        )
        expect(error).toBeNull()
        expect(data?.sessions?.['1'].id).toBe('1')
        expect(data?.speakers?.['s1'].name).toBe('Jane')
    })
})

describe('parseEventJson problems', () => {
    it('reports the problems of the talks and of the speakers', () => {
        const { problems } = parseEventJson(
            JSON.stringify({
                sessions: [{ title: 'Without id' }],
                speakers: [{ id: 's1' }, { id: 's1' }],
            })
        )

        expect(problems).toEqual([
            { code: 'invalidId', collection: 'sessions', entries: ['0'] },
            { code: 'duplicateId', collection: 'speakers', entries: ['s1'] },
        ])
    })
})

describe('normalizeEventData without ids', () => {
    it('gives an empty id, not the text "undefined"', () => {
        const result = normalizeEventData({
            sessions: { t1: { title: 'Talk' } },
            speakers: { s1: { id: null, name: 'Jane' } },
        } as never)

        expect(Object.values(result.sessions ?? {})[0].id).toBe('')
        expect(Object.values(result.speakers ?? {})[0].id).toBe('')
    })
})
