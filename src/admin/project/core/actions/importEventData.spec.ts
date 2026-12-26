import { describe, it, expect, vi, beforeEach } from 'vitest'

// Capture every batch.set() call across the test so we can assert on the
// document ids and payloads written to Firestore.
interface RecordedOp {
    collection: string
    docId: string
    path: string
    data: Record<string, unknown>
    merge: unknown
}

let recordedOps: RecordedOp[] = []
let committedBatches = 0
let failingBatch: number | null = null
let existingIds: Record<string, string[]> = {}
let votesByTalk: Record<string, object> = {}

vi.mock('../../../notification/notifcationActions', () => ({
    addNotification: (payload: unknown) => ({ type: 'NOTIFY', payload }),
}))

vi.mock('../../../../firebase', () => ({ fireStoreMainInstance: {} }))

interface FakeRef {
    __path: string[]
}

vi.mock('firebase/firestore', () => ({
    serverTimestamp: () => 'SERVER_TS',
    // fireStoreMainInstance (mocked as {}) has no path: it is the root.
    collection: (parent: Partial<FakeRef>, ...segments: string[]) => ({
        __path: [...(parent.__path ?? []), ...segments],
    }),
    doc: (parent: Partial<FakeRef>, ...segments: string[]) => ({
        __path: [...(parent.__path ?? []), ...segments],
    }),
    getDocsFromServer: (ref: FakeRef) =>
        Promise.resolve({
            docs: (existingIds[ref.__path.join('/')] ?? []).map((id) => ({
                id,
                data: () => votesByTalk[id],
            })),
        }),
    writeBatch: () => {
        const ops: RecordedOp[] = []
        return {
            set: (
                ref: FakeRef,
                data: Record<string, unknown>,
                options: unknown
            ) => {
                // The SDK refuses both when the document is added to the batch
                if (Object.values(data).includes(undefined)) {
                    throw new Error('Unsupported field value: undefined')
                }
                if (Object.values(data).flat().some(Array.isArray)) {
                    throw new Error('Nested arrays are not supported')
                }
                ops.push({
                    collection: ref.__path[ref.__path.length - 2],
                    docId: ref.__path[ref.__path.length - 1],
                    path: ref.__path.join('/'),
                    data,
                    merge: options,
                })
            },
            commit: () => {
                if (committedBatches === failingBatch) {
                    return Promise.reject(new Error('permission-denied'))
                }
                committedBatches++
                recordedOps.push(...ops)
                return Promise.resolve()
            },
        }
    },
}))

import {
    importEventData,
    ImportInterruptedError,
    readExistingIds,
    readTalkIdsWithVotes,
    writeEventData,
} from './importEventData'

const run = (projectId: string, data: unknown, dispatch: unknown = () => {}) =>
    (
        importEventData(projectId, data as never) as (
            d: unknown
        ) => Promise<unknown>
    )(dispatch)

beforeEach(() => {
    recordedOps = []
    committedBatches = 0
    failingBatch = null
    existingIds = {}
    votesByTalk = {}
})

describe('importEventData', () => {
    it('does not look for existing data, the event was just created', async () => {
        existingIds = { 'projects/proj1/talks': ['t1'] }

        await run('proj1', { sessions: { t1: { id: 't1', title: 'Talk' } } })

        expect(recordedOps[0].data.createdAt).toBe('SERVER_TS')
    })

    it('writes speakers and talks using the JSON ids as document ids', async () => {
        const summary = (await run('proj1', {
            sessions: {
                t1: { id: 't1', title: 'Talk 1', speakers: ['s1'] },
            },
            speakers: {
                s1: { id: 's1', name: 'Jane' },
            },
        })) as { talkCount: number; speakerCount: number }

        expect(summary).toEqual({ talkCount: 1, speakerCount: 1 })

        const speaker = recordedOps.find((o) => o.collection === 'speakers')
        const talk = recordedOps.find((o) => o.collection === 'talks')

        expect(speaker?.docId).toBe('s1')
        expect(talk?.docId).toBe('t1')
        expect(speaker?.path).toBe('projects/proj1/speakers/s1')
        expect(talk?.path).toBe('projects/proj1/talks/t1')
        // serverTimestamp() is stamped on each imported doc.
        expect(speaker?.data.createdAt).toBe('SERVER_TS')
        expect(talk?.data.updatedAt).toBe('SERVER_TS')
        // Writes are merged so re-import is idempotent per id.
        expect(talk?.merge).toEqual({ merge: true })
    })

    it('normalizes numeric ids before writing', async () => {
        await run('proj1', {
            sessions: { 2: { id: 2, title: 'Talk' } },
            speakers: {},
        })
        const talk = recordedOps.find((o) => o.collection === 'talks')
        expect(talk?.docId).toBe('2')
    })

    it('chunks writes into batches under the 500 op Firestore limit', async () => {
        const sessions: Record<string, unknown> = {}
        for (let i = 0; i < 1000; i++) {
            sessions['t' + i] = { id: 't' + i, title: 'T' + i }
        }
        const summary = (await run('proj1', { sessions, speakers: {} })) as {
            talkCount: number
        }

        expect(summary.talkCount).toBe(1000)
        // 1000 talks / 450 per batch => 3 commits (speakers batch is empty/skipped).
        expect(committedBatches).toBe(3)
    })

    it('handles an empty payload without writing anything', async () => {
        const summary = (await run('proj1', {})) as {
            talkCount: number
            speakerCount: number
        }
        expect(summary).toEqual({ talkCount: 0, speakerCount: 0 })
        expect(recordedOps).toHaveLength(0)
        expect(committedBatches).toBe(0)
    })

    it('rejects ids containing a slash and notifies, without writing', async () => {
        const dispatch = vi.fn()
        await expect(
            run(
                'proj1',
                {
                    sessions: { 'a/b': { id: 'a/b', title: 'Bad' } },
                    speakers: {},
                },
                dispatch
            )
        ).rejects.toThrow(/Invalid talk id/)

        // No partial write happened and the user was notified.
        expect(recordedOps).toHaveLength(0)
        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'NOTIFY' })
        )
    })
})

describe('readTalkIdsWithVotes', () => {
    it('ignores the talks whose votes were all withdrawn', async () => {
        existingIds = { 'projects/proj1/sessionVotes': ['voted', 'withdrawn'] }
        votesByTalk = {
            voted: { fun: 1 },
            withdrawn: { fun: 0, comment: { v1: {} } },
        }

        await expect(readTalkIdsWithVotes('proj1')).resolves.toEqual(
            new Set(['voted'])
        )
    })
})

describe('writeEventData into an event that has data', () => {
    const write = async (data: unknown, onProgress?: () => void) =>
        writeEventData(
            'proj1',
            data as never,
            await readExistingIds('proj1'),
            onProgress
        )

    it('keeps the creation date of existing talks and speakers', async () => {
        existingIds = {
            'projects/proj1/talks': ['t1'],
            'projects/proj1/speakers': ['s1'],
        }

        await write({
            sessions: {
                t1: { id: 't1', title: 'Known', createdAt: 'from the file' },
                t2: { id: 't2', title: 'New', createdAt: 'from the file' },
            },
            speakers: { s1: { id: 's1', name: 'Jane' } },
        })

        const dataOf = (id: string) =>
            recordedOps.find((op) => op.docId === id)?.data
        expect(dataOf('t1')).toEqual({
            id: 't1',
            title: 'Known',
            updatedAt: 'SERVER_TS',
        })
        expect(dataOf('s1')).not.toHaveProperty('createdAt')
        expect(dataOf('t2')?.createdAt).toBe('SERVER_TS')
    })

    it('leaves the fields that are missing or blank in the file as they are', async () => {
        existingIds = { 'projects/proj1/talks': ['t1'] }

        await write({
            sessions: {
                t1: {
                    id: 't1',
                    title: 'Known',
                    tags: null,
                    speakers: '',
                    startTime: '',
                },
            },
        })

        expect(recordedOps[0].data).toEqual({
            id: 't1',
            title: 'Known',
            updatedAt: 'SERVER_TS',
        })
    })

    it('gives a new talk the defaults of the admin panel', async () => {
        await write({
            sessions: { t1: { id: 't1', title: 'New', trackTitle: null } },
        })

        expect(recordedOps[0].data).toMatchObject({
            trackTitle: '',
            tags: [],
            speakers: [],
        })
    })

    it('keeps the speakers a talk references by number', async () => {
        await write({
            sessions: { 1: { id: 1, title: 'Talk', speakers: [10] } },
            speakers: { 10: { id: 10, name: 'Jane' } },
        })

        const talk = recordedOps.find((op) => op.collection === 'talks')
        expect(talk?.data.speakers).toEqual(['10'])
    })

    it('tells what is saved after each batch', async () => {
        const onProgress = vi.fn()
        const sessions = Object.fromEntries(
            Array.from({ length: 500 }, (_, i) => [
                `t${i}`,
                { id: `t${i}`, title: `Talk ${i}` },
            ])
        )

        await write({ sessions }, onProgress)

        expect(onProgress.mock.calls.flat()).toEqual([
            { talkCount: 450, speakerCount: 0 },
            { talkCount: 500, speakerCount: 0 },
        ])
    })

    it('says what was written when a batch fails, and can be retried', async () => {
        const speakers = Object.fromEntries(
            Array.from({ length: 400 }, (_, i) => [
                `s${i}`,
                { id: `s${i}`, name: `Speaker ${i}` },
            ])
        )
        const sessions = Object.fromEntries(
            Array.from({ length: 100 }, (_, i) => [
                `t${i}`,
                { id: `t${i}`, title: `Talk ${i}` },
            ])
        )
        failingBatch = 1

        const error = await write({ sessions, speakers }).catch((err) => err)

        expect(error).toBeInstanceOf(ImportInterruptedError)
        expect(error.written).toEqual({ talkCount: 50, speakerCount: 400 })
        expect(error.message).toContain('permission-denied')

        const writtenIds = (collection: string) =>
            recordedOps
                .filter((op) => op.collection === collection)
                .map((op) => op.docId)
        existingIds = {
            'projects/proj1/talks': writtenIds('talks'),
            'projects/proj1/speakers': writtenIds('speakers'),
        }
        recordedOps = []
        failingBatch = null

        await expect(write({ sessions, speakers })).resolves.toEqual({
            talkCount: 100,
            speakerCount: 400,
        })
        const created = recordedOps.filter((op) => 'createdAt' in op.data)
        expect(created).toHaveLength(50)
        expect(created.every((op) => op.collection === 'talks')).toBe(true)
    })

    it('commits nothing when Firestore refuses a later document', async () => {
        const sessions: Record<string, unknown> = Object.fromEntries(
            Array.from({ length: 500 }, (_, i) => [
                `t${i}`,
                { id: `t${i}`, title: `Talk ${i}` },
            ])
        )
        sessions['t499'] = { id: 't499', title: 'Refused', extra: [['a']] }

        await expect(write({ sessions })).rejects.toThrow(/Nested arrays/)
        expect(committedBatches).toBe(0)
    })
})
