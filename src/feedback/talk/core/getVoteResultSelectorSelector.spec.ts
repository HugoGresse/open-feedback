import { describe, expect, it, vi } from 'vitest'
import type { RootState } from '../../../store'

vi.mock('../../../firebase.ts', () => ({}))

import { getVoteResultSelectorSelector } from './getVoteResultSelectorSelector'

const date = { toDate: () => new Date(0) }

const stateOf = (privateComments?: boolean) =>
    ({
        talk: { selected: 't1' },
        project: {
            project: { id: 'p1', privateComments },
            talkVotes: {
                t1: {
                    id: 't1',
                    bool: 2,
                    scale: { 1: 3, na: 1 },
                    text: {
                        c1: { text: 'hi', createdAt: date, updatedAt: date },
                    },
                },
            },
        },
    }) as unknown as RootState

describe('getVoteResultSelectorSelector', () => {
    it('returns the comments when they are public', () => {
        const results = getVoteResultSelectorSelector(stateOf(), null, false)
        expect(results.bool).toBe(2)
        expect(results.text).toHaveLength(1)
    })

    it('returns the counts without the comments when they are private', () => {
        const results = getVoteResultSelectorSelector(
            stateOf(true),
            'true',
            true
        )
        expect(results).toEqual({
            id: 't1',
            bool: 2,
            scale: { 1: 3, na: 1 },
        })
    })
})
