import { beforeEach, describe, expect, it, vi } from 'vitest'

const collections = vi.hoisted(
    () => ({ current: {} }) as { current: Record<string, object> }
)
vi.mock('../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('firebase/firestore', () => ({
    collection: (_db: unknown, ...path: string[]) => path.join('/'),
    doc: (_db: unknown, ...path: string[]) => path,
    getDocs: async (path: string) => ({
        docs: Object.entries(collections.current[path] ?? {}).map(
            ([id, data]) => ({ id, data: () => data })
        ),
    }),
    getDoc: async (path: string[]) => ({
        data: () =>
            (
                collections.current[path.slice(0, -1).join('/')] as
                    | Record<string, object>
                    | undefined
            )?.[path[path.length - 1]],
    }),
}))

import {
    fetchProjectTalkVotes,
    fetchTalkVotes,
    mergeTalkVotes,
} from './talkVotes'

describe('mergeTalkVotes', () => {
    it('puts the private comments next to the counts', () => {
        expect(
            mergeTalkVotes({ bool: 2 }, { text: { c1: { text: 'hi' } } })
        ).toEqual({ bool: 2, text: { c1: { text: 'hi' } } })
    })

    it('counts once a comment read in both documents during a switch', () => {
        expect(
            mergeTalkVotes(
                { text: { c1: { text: 'hi' }, c2: { text: 'yo' } } },
                { text: { c1: { text: 'hi' } } }
            )
        ).toEqual({ text: { c1: { text: 'hi' }, c2: { text: 'yo' } } })
    })

    it('returns no votes without documents', () => {
        expect(mergeTalkVotes(undefined, undefined)).toEqual({})
    })
})

describe('fetching the votes', () => {
    beforeEach(() => {
        collections.current = {
            'projects/p1/sessionVotes': { t1: { bool: 1 }, t2: { bool: 3 } },
            'projects/p1/privateSessionVotes': {
                t1: { text: { c1: { text: 'hi' } } },
                t3: { text: { c2: { text: 'yo' } } },
            },
        }
    })

    it('reads every talk, with its private comments', async () => {
        expect(await fetchProjectTalkVotes('p1')).toEqual({
            t1: { bool: 1, text: { c1: { text: 'hi' } } },
            t2: { bool: 3 },
            t3: { text: { c2: { text: 'yo' } } },
        })
    })

    it('reads one talk, with its private comments', async () => {
        expect(await fetchTalkVotes('p1', 't1')).toEqual({
            bool: 1,
            text: { c1: { text: 'hi' } },
        })
        expect(await fetchTalkVotes('p1', 'unknown')).toEqual({})
    })
})
