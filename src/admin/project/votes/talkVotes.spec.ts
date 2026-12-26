import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = vi.hoisted(() => ({
    docs: {} as Record<string, object>,
    reads: [] as string[],
    afterRead: () => {},
}))
vi.mock('../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('firebase/firestore', () => {
    const path = (_db: unknown, ...segments: string[]) => segments.join('/')
    const read = <T>(readPath: string, result: T): T => {
        store.reads.push(readPath)
        store.afterRead()
        return result
    }
    return {
        collection: path,
        doc: path,
        getDoc: async (docPath: string) => {
            const data = store.docs[docPath]
            return read(docPath, { data: () => data })
        },
        getDocs: async (collectionPath: string) => {
            const docs = Object.entries(store.docs)
                .filter(([docPath]) => docPath.startsWith(`${collectionPath}/`))
                .map(([docPath, data]) => ({
                    id: docPath.split('/').pop(),
                    data: () => data,
                }))
            return read(collectionPath, {
                docs,
                metadata: { fromCache: false },
            })
        },
    }
})

import {
    fetchProjectTalkVotes,
    fetchTalkVotes,
    mergeTalkVotes,
} from './talkVotes'

const PROJECT = 'projects/p1'
const PUBLIC = `${PROJECT}/sessionVotes`
const PRIVATE = `${PROJECT}/privateSessionVotes`
const comments = { text: { c1: { text: 'hi' } } }

beforeEach(() => {
    store.docs = {}
    store.reads = []
    store.afterRead = () => {}
})

describe('mergeTalkVotes', () => {
    it('puts the private comments next to the counts', () => {
        expect(mergeTalkVotes({ bool: 2 }, comments)).toEqual({
            bool: 2,
            ...comments,
        })
        expect(mergeTalkVotes(comments, { bool: 2 })).toEqual({
            bool: 2,
            ...comments,
        })
    })

    it('keeps the comments of a vote item which also has a count', () => {
        expect(mergeTalkVotes({ text: 2 }, comments)).toEqual(comments)
        expect(mergeTalkVotes(comments, { text: 2 })).toEqual(comments)
    })

    it('counts once a comment read in both documents during a switch', () => {
        expect(
            mergeTalkVotes(
                { text: { c1: { text: 'hi' }, c2: { text: 'yo' } } },
                comments
            )
        ).toEqual({ text: { c1: { text: 'hi' }, c2: { text: 'yo' } } })
    })
})

describe('fetching the votes', () => {
    it('reads only the public votes of an event which never had the setting', async () => {
        store.docs = {
            [PROJECT]: {},
            [`${PUBLIC}/t1`]: { bool: 1, ...comments },
        }

        expect(await fetchProjectTalkVotes('p1')).toEqual({
            t1: { bool: 1, ...comments },
        })
        expect(await fetchTalkVotes('p1', 't1')).toEqual({
            bool: 1,
            ...comments,
        })
        expect(await fetchTalkVotes('p1', 'unknown')).toEqual({})
        expect(store.reads.filter((path) => path.startsWith(PRIVATE))).toEqual(
            []
        )
    })

    it('reads every talk with its private comments', async () => {
        store.docs = {
            [PROJECT]: { privateComments: true },
            [`${PUBLIC}/t1`]: { bool: 1 },
            [`${PUBLIC}/t2`]: { bool: 3 },
            [`${PRIVATE}/t1`]: comments,
            [`${PRIVATE}/t3`]: comments,
        }

        expect(await fetchProjectTalkVotes('p1')).toEqual({
            t1: { bool: 1, ...comments },
            t2: { bool: 3 },
            t3: comments,
        })
        expect(await fetchTalkVotes('p1', 't1')).toEqual({
            bool: 1,
            ...comments,
        })
    })

    it.each([
        { before: undefined, after: true, from: PUBLIC, to: PRIVATE },
        { before: false, after: true, from: PUBLIC, to: PRIVATE },
        { before: true, after: false, from: PRIVATE, to: PUBLIC },
    ])(
        'finds the comments of an event switched from $before to $after after its setting is read',
        async ({ before, after, from, to }) => {
            const startSwitch = () => {
                store.docs = {
                    [PROJECT]: { privateComments: before },
                    [`${from}/t1`]: comments,
                }
                store.reads = []
                // Moved before the read of the collection it leaves
                store.afterRead = () => {
                    if (store.reads.length === (before === undefined ? 1 : 2)) {
                        store.docs = {
                            [PROJECT]: { privateComments: after },
                            [`${to}/t1`]: comments,
                        }
                    }
                }
            }

            startSwitch()
            expect(await fetchProjectTalkVotes('p1')).toEqual({ t1: comments })
            startSwitch()
            expect(await fetchTalkVotes('p1', 't1')).toEqual(comments)
        }
    )

    it.each([
        { privateComments: true, from: PUBLIC, to: PRIVATE },
        { privateComments: false, from: PRIVATE, to: PUBLIC },
    ])(
        'finds the comments moved between two reads (private: $privateComments)',
        async ({ privateComments, from, to }) => {
            const startMove = () => {
                store.docs = {
                    [PROJECT]: { privateComments },
                    [`${from}/t1`]: comments,
                }
                store.reads = []
                store.afterRead = () => {
                    if (store.reads.length === 2) {
                        store.docs = {
                            [PROJECT]: { privateComments },
                            [`${to}/t1`]: comments,
                        }
                    }
                }
            }

            startMove()
            expect(await fetchProjectTalkVotes('p1')).toEqual({ t1: comments })
            startMove()
            expect(await fetchTalkVotes('p1', 't1')).toEqual(comments)
        }
    )
})
