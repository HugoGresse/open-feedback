import { describe, expect, it } from 'vitest'
import { assertValidEventIds, buildImportPlan } from './importPlan'
import type { EventData } from '../../../../core/setupType/eventDataNormalization'

const data: EventData = {
    sessions: {
        t1: { id: 't1', title: 'Known', speakers: ['s1', 'gone'] },
        t2: { id: 't2', title: 'New', speakers: ['s2', 'inEvent', 'gone'] },
        t3: { id: 't3', title: 'New, without speakers' },
    },
    speakers: {
        s1: { id: 's1', name: 'Known' },
        s2: { id: 's2', name: 'New' },
    },
}

describe('buildImportPlan', () => {
    it('counts what is added and what is updated, by id', () => {
        const plan = buildImportPlan(data, {
            talks: new Set(['t1', 'notInTheFile']),
            speakers: new Set(['s1', 'inEvent']),
        })

        expect(plan.talks).toEqual({ added: 2, updated: 1 })
        expect(plan.speakers).toEqual({ added: 1, updated: 1 })
    })

    it('counts once the speakers found neither in the file nor in the event', () => {
        const plan = buildImportPlan(data, {
            talks: new Set(),
            speakers: new Set(['inEvent']),
        })

        expect(plan.missingSpeakers).toBe(1)
    })

    it('counts the added talks that would get the votes of a deleted one', () => {
        const plan = buildImportPlan(
            data,
            { talks: new Set(['t1']), speakers: new Set() },
            new Set(['t1', 't2', 'notInTheFile'])
        )

        expect(plan.talksWithFormerVotes).toBe(1)
    })
})

describe('assertValidEventIds', () => {
    it.each(['', 'a/b', '.', '..', '__reserved__'])(
        'refuses "%s" as an id',
        (id) => {
            expect(() =>
                assertValidEventIds({ sessions: { [id]: { id } } })
            ).toThrow(/Invalid talk id/)
            expect(() =>
                assertValidEventIds({ speakers: { [id]: { id } } })
            ).toThrow(/Invalid speaker id/)
        }
    )

    it('accepts any other id', () => {
        expect(() => assertValidEventIds(data)).not.toThrow()
    })
})
