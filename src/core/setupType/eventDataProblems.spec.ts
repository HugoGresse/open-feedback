import { describe, expect, it } from 'vitest'
import { findEventDataProblems, isValidDocId } from './eventDataProblems'

const talk = { id: 't1', title: 'Talk' }

describe('findEventDataProblems', () => {
    it('finds none in a valid event, numeric ids included', () => {
        expect(
            findEventDataProblems({
                sessions: {
                    0: { id: 0, speakers: [10, 's1', null], tags: null },
                    t1: talk,
                },
                speakers: [{ id: 10 }, { id: 's1' }],
            })
        ).toEqual([])
        expect(findEventDataProblems({})).toEqual([])
    })

    it.each([
        ['invalidEntry', { t1: 'Talk' }, ['t1']],
        ['invalidId', { key: { title: 'Without id' } }, ['key']],
        ['invalidId', { key: { id: { $oid: '1' } } }, ['key']],
        ['duplicateId', { a: talk, b: { ...talk, title: 'Other' } }, ['t1']],
        ['duplicateId', { a: { id: 1 }, b: { id: '1' } }, ['1']],
        [
            'invalidReference',
            { t1: { ...talk, speakers: [{ id: 's' }] } },
            ['t1'],
        ],
        ['invalidReference', { t1: { ...talk, tags: [['web']] } }, ['t1']],
        [
            'invalidHideInFeedback',
            { t1: { ...talk, hideInFeedback: 'no' } },
            ['t1'],
        ],
        [
            'invalidHideInFeedback',
            { t1: { ...talk, hideInFeedback: 1 } },
            ['t1'],
        ],
    ])('reports %s', (code, sessions, entries) => {
        expect(findEventDataProblems({ sessions })).toEqual([
            { code, collection: 'sessions', entries },
        ])
    })

    it('accepts the blanks of generated files', () => {
        expect(
            findEventDataProblems({
                sessions: [null, { ...talk, speakers: [''], tags: [''] }],
                speakers: [null, { id: 's1', tags: [{ label: 'GDE' }] }],
            })
        ).toEqual([])
    })

    it('finds duplicates among ids named like object properties', () => {
        const entry = { id: 'constructor' }
        expect(findEventDataProblems({ speakers: [entry, entry] })).toEqual([
            {
                code: 'duplicateId',
                collection: 'speakers',
                entries: ['constructor'],
            },
        ])
    })

    it('allows a talk and a speaker with the same id', () => {
        expect(
            findEventDataProblems({
                sessions: { 1: { id: 1 } },
                speakers: { 1: { id: 1 } },
            })
        ).toEqual([])
    })
})

describe('hideInFeedback', () => {
    it.each([true, false, 'true', 'FALSE', '', null, undefined])(
        'accepts %j',
        (hideInFeedback) => {
            expect(
                findEventDataProblems({
                    sessions: { t1: { ...talk, hideInFeedback } },
                })
            ).toEqual([])
        }
    )
})

describe('isValidDocId', () => {
    it('counts the length in bytes, as Firestore does', () => {
        expect(isValidDocId('é'.repeat(750))).toBe(true)
        expect(isValidDocId('é'.repeat(751))).toBe(false)
    })
})
