import { describe, expect, test, vi } from 'vitest'
import { countSpeakers } from './countSpeakers'
import { OpenfeedbackApi } from '../../core/setupType/openfeedback/OpefeedbackApi'

const getCountFromServer = vi.hoisted(() =>
    vi.fn((_query: { path: string }) =>
        Promise.resolve({ data: () => ({ count: 42 }) })
    )
)
const getDocs = vi.hoisted(() => vi.fn())

vi.mock('firebase/firestore', () => ({
    // Fake references: their path only
    doc: (parent: { path?: string }, ...segments: string[]) => ({
        path: [parent.path, ...segments].filter(Boolean).join('/'),
    }),
    collection: (parent: { path?: string }, ...segments: string[]) => ({
        path: [parent.path, ...segments].filter(Boolean).join('/'),
    }),
    getCountFromServer,
    getDocs,
}))
vi.mock('../../firebase.ts', () => ({ fireStoreMainInstance: {} }))

describe('countSpeakers', () => {
    test('counts server side when the source can, without loading the speakers', async () => {
        const getSpeakers = vi.fn()

        const count = await countSpeakers({
            getSpeakers,
            countSpeakers: () => Promise.resolve(3),
        })

        expect(count).toBe(3)
        expect(getSpeakers).not.toHaveBeenCalled()
    })

    test('counts the loaded speakers of the other sources', async () => {
        const count = await countSpeakers({
            getSpeakers: () =>
                Promise.resolve({
                    a: { id: 'a', name: 'A' },
                    b: { id: 'b', name: 'B' },
                }),
        })

        expect(count).toBe(2)
    })

    test('counts 0 for a source that resolves to no speakers', async () => {
        const count = await countSpeakers({
            getSpeakers: () =>
                Promise.resolve(undefined as unknown as Record<string, never>),
        })

        expect(count).toBe(0)
    })

    test('an Open Feedback event counts its speakers collection with an aggregation query', async () => {
        const count = await countSpeakers(new OpenfeedbackApi('eventId'))

        expect(count).toBe(42)
        expect(getCountFromServer).toHaveBeenCalledWith({
            path: 'projects/eventId/speakers',
        })
        expect(getDocs).not.toHaveBeenCalled()
    })
})
