import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getVoteItemTypes, readVoteItemType } from './voteItemTypes'

describe('getVoteItemTypes', () => {
    it('gives the type of each vote item by id', () => {
        expect([
            ...getVoteItemTypes({
                voteItems: [
                    { id: 'fun', type: 'boolean' },
                    { id: 'comment', type: 'text' },
                ],
            }),
        ]).toEqual([
            ['fun', 'boolean'],
            ['comment', 'text'],
        ])
    })

    it('takes an item without a known type for a boolean, like the voter page', () => {
        const types = getVoteItemTypes({
            voteItems: [{ id: 'old' }, { id: 'other', type: 'stars' }],
        })
        expect([...types.values()]).toEqual(['boolean', 'boolean'])
    })

    it.each([undefined, {}, { voteItems: null }])('accepts %j', (project) => {
        expect(getVoteItemTypes(project).size).toBe(0)
    })
})

describe('readVoteItemType', () => {
    const fun = { id: 'fun', type: 'boolean' }
    const comment = { id: 'comment', type: 'text' }

    // Each its own path: the types are kept by event
    const getProject = (path: string, voteItems: unknown[]) => {
        const get = vi.fn(async () => ({ data: () => ({ voteItems }) }))
        return {
            get,
            ref: {
                path,
                get,
            } as unknown as FirebaseFirestore.DocumentReference,
        }
    }

    beforeEach(() => {
        vi.useFakeTimers()
    })
    afterEach(() => {
        vi.useRealTimers()
    })

    it('reads the event once a minute', async () => {
        const { ref, get } = getProject('projects/busy', [fun])
        for (let i = 0; i < 5; i++) {
            expect(await readVoteItemType(ref, 'fun')).toBe('boolean')
        }
        expect(get).toHaveBeenCalledTimes(1)

        vi.advanceTimersByTime(60_000)
        await readVoteItemType(ref, 'fun')
        expect(get).toHaveBeenCalledTimes(2)
    })

    it('reads the event again for a vote item just added', async () => {
        const voteItems = [fun]
        const { ref } = getProject('projects/edited', voteItems)
        expect(await readVoteItemType(ref, 'comment')).toBeUndefined()

        voteItems.push(comment)
        expect(await readVoteItemType(ref, 'comment')).toBe('text')
    })

    it('does not mix the events', async () => {
        const first = getProject('projects/first', [fun])
        const second = getProject('projects/second', [{ ...fun, type: 'text' }])
        expect(await readVoteItemType(first.ref, 'fun')).toBe('boolean')
        expect(await readVoteItemType(second.ref, 'fun')).toBe('text')
    })
})
