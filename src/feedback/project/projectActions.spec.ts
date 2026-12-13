import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../store'

// A Firestore reference is its path. getDoc resolves when the test resolves
// it, onSnapshot calls back when the test emits on the path (emit()).
const firestore = vi.hoisted(() => {
    type Deferred = {
        path: string
        resolve: (data: object | undefined) => void
        reject: (error: Error) => void
    }
    return {
        reads: [] as Deferred[],
        listeners: [] as {
            path: string
            next: (snapshot: unknown) => void
            error: (error: Error) => void
        }[],
        unsubscribed: [] as string[],
    }
})
const snapshot = (
    path: string,
    data: object | undefined,
    fromCache = false
) => ({
    id: path.split('/').pop(),
    metadata: { fromCache },
    exists: () => data !== undefined,
    data: () => data,
    forEach: () => {},
})

vi.mock('../../firebase.ts', () => ({
    getPublicReadsFirestore: () => 'public',
    fireStoreMainInstance: 'main',
}))
vi.mock('firebase/firestore', () => ({
    doc: (parent: string, ...segments: string[]) =>
        [parent, ...segments].join('/'),
    collection: (parent: string, name: string) => `${parent}/${name}`,
    getDoc: (path: string) =>
        new Promise((resolve, reject) => {
            firestore.reads.push({
                path,
                resolve: (data) => resolve(snapshot(path, data)),
                reject,
            })
        }),
    getDocs: (path: string) =>
        new Promise((resolve, reject) => {
            firestore.reads.push({
                path,
                resolve: (data) => resolve(snapshot(path, data)),
                reject,
            })
        }),
    onSnapshot: (
        path: string,
        next: (snapshot: unknown) => void,
        error: (error: Error) => void
    ) => {
        firestore.listeners.push({ path, next, error })
        return () => firestore.unsubscribed.push(path)
    },
}))

// The actions keep the voter page load and its prefetched reads in their
// module: a fresh one per test
let { getProject, getVoteResult } = await import('./projectActions')
let projectApiModule = await import('../../core/setupType/projectApi')

const read = (path: string) => {
    const found = firestore.reads.find((r) => r.path === path)
    if (!found) {
        throw new Error(`No read of ${path}`)
    }
    return found
}
const readPaths = () => firestore.reads.map((r) => r.path)
const listenerPaths = () => firestore.listeners.map((l) => l.path)
const emit = (path: string, data: object | undefined, fromCache = false) => {
    for (const listener of firestore.listeners.filter((l) => l.path === path)) {
        listener.next(snapshot(path, data, fromCache))
    }
}
const flush = () => new Promise((resolve) => setTimeout(resolve))

type Action = { payload?: unknown }
const newDispatch = () => vi.fn<(action: Action) => void>()
const asDispatch = (dispatch: ReturnType<typeof newDispatch>) =>
    dispatch as unknown as AppDispatch

const stateWith = (project: object) =>
    ({
        project: { project: { id: 'p1', ...project } },
    }) as unknown as RootState

beforeEach(async () => {
    vi.resetModules()
    ;({ getProject, getVoteResult } = await import('./projectActions'))
    projectApiModule = await import('../../core/setupType/projectApi')
    firestore.reads = []
    firestore.listeners = []
    firestore.unsubscribed = []
})

describe('getProject', () => {
    it('reads the talks and speakers of a talk list alongside the project', () => {
        const dispatch = newDispatch()
        getProject('p1', {})(
            asDispatch(dispatch),
            () => ({}) as RootState,
            undefined
        )

        expect(readPaths()).toEqual([
            'public/projects/p1/talks',
            'public/projects/p1/speakers',
            'public/projects/p1',
        ])
    })

    it('reads the talk, its vote results and the speakers of a talk page alongside the project', () => {
        const dispatch = newDispatch()
        getProject('p1', { talkId: 't1' })(
            asDispatch(dispatch),
            () => ({}) as RootState,
            undefined
        )

        expect(readPaths()).toEqual([
            'public/projects/p1/talks/t1',
            'public/projects/p1/speakers',
            'public/projects/p1',
        ])
        expect(listenerPaths()).toEqual(['public/projects/p1/sessionVotes/t1'])
    })

    it('stops the vote results listener when the project does not exist', async () => {
        const loaded = getProject('p1', { talkId: 't1' })(
            asDispatch(newDispatch()),
            () => ({}) as RootState,
            undefined
        )
        read('public/projects/p1').resolve(undefined)
        await loaded

        expect(firestore.unsubscribed).toEqual([
            'public/projects/p1/sessionVotes/t1',
        ])
    })

    it('keeps the prefetched reads for an openfeedbackv1 project', async () => {
        const dispatch = newDispatch()
        const loaded = getProject('p1', { talkId: 't1' })(
            asDispatch(dispatch),
            () => ({}) as RootState,
            undefined
        )
        read('public/projects/p1').resolve({ setupType: 'openfeedbackv1' })
        await loaded
        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                payload: expect.objectContaining({ id: 'p1' }),
            })
        )

        const talk = projectApiModule.projectApi.getTalk('t1')
        read('public/projects/p1/talks/t1').resolve({ title: 'First' })
        await expect(talk).resolves.toEqual({
            t1: { id: 't1', title: 'First' },
        })
        // No read made again
        expect(readPaths()).toHaveLength(3)
    })

    it('reads the talks of another setupType from its own source', async () => {
        const dispatch = newDispatch()
        const loaded = getProject('p1', {})(
            asDispatch(dispatch),
            () => ({}) as RootState,
            undefined
        )
        read('public/projects/p1').resolve({
            setupType: 'jsonurl',
            config: { jsonUrl: 'https://example.com/event.json' },
        })
        await loaded

        expect(projectApiModule.projectApi.constructor.name).toBe('JsonUrlApi')
    })

    it('shares one load between the two effect runs of React StrictMode', () => {
        const dispatch = newDispatch()
        const first = getProject('p1', {})(
            asDispatch(dispatch),
            () => ({}) as RootState,
            undefined
        )
        const second = getProject('p1', {})(
            asDispatch(dispatch),
            () => ({}) as RootState,
            undefined
        )

        expect(second).toBe(first)
        expect(readPaths()).toHaveLength(3)
    })

    it('keeps the admin dashboard on the signed-in instance, without prefetching', async () => {
        const dispatch = newDispatch()
        const loaded = getProject('p1')(
            asDispatch(dispatch),
            () => ({}) as RootState,
            undefined
        )
        expect(readPaths()).toEqual(['main/projects/p1'])

        read('main/projects/p1').resolve({ setupType: 'openfeedbackv1' })
        await loaded

        // The admin adds and edits talks through this API
        projectApiModule.projectApi.getTalks()
        expect(readPaths()).toEqual([
            'main/projects/p1',
            'main/projects/p1/talks',
        ])
    })
})

describe('getVoteResult', () => {
    const results = 'public/projects/p1/sessionVotes/t1'

    const openTalkPage = () =>
        getProject('p1', { talkId: 't1' })(
            asDispatch(newDispatch()),
            () => ({}) as RootState,
            undefined
        )
    const payloads = (dispatch: ReturnType<typeof newDispatch>) =>
        dispatch.mock.calls.map(([action]) => action.payload)

    it('reads the results once from the prefetched listener, then stops it', async () => {
        openTalkPage()
        const dispatch = newDispatch()

        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({}),
            undefined
        )
        emit(results, { item: 3 })
        await flush()

        expect(payloads(dispatch)).toEqual([{ id: 't1', item: 3 }])
        expect(listenerPaths()).toEqual([results])
        expect(readPaths()).not.toContain(results)
        expect(firestore.unsubscribed).toEqual([results])
    })

    it('reads from the server when the prefetched listener only has the cache (offline)', async () => {
        openTalkPage()
        const dispatch = newDispatch()

        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({}),
            undefined
        )
        emit(results, undefined, true)
        await flush()
        read(results).resolve({ item: 1 })
        await flush()

        expect(payloads(dispatch)).toEqual([{ id: 't1', item: 1 }])
    })

    it('reads the results of another talk than the prefetched one', () => {
        openTalkPage()
        getVoteResult('t2')(
            asDispatch(newDispatch()),
            () => stateWith({}),
            undefined
        )

        expect(readPaths()).toContain('public/projects/p1/sessionVotes/t2')
        // The listener of t1 is not left running
        expect(firestore.unsubscribed).toEqual([results])
    })

    it('takes over the prefetched listener for live results: one listener, no stale first snapshot', async () => {
        openTalkPage()
        // Received before the talk page asks for them
        emit(results, { item: 3 })
        const dispatch = newDispatch()

        const unsubscribe = getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({ liveUserVotes: true }),
            undefined
        )
        emit(results, { item: 4 })

        expect(payloads(dispatch)).toEqual([
            { id: 't1', item: 3 },
            { id: 't1', item: 4 },
        ])
        expect(listenerPaths()).toEqual([results])
        unsubscribe?.()
        await flush()
        expect(firestore.unsubscribed).toEqual([results])
    })

    it('keeps one live listener across the two effect runs of React StrictMode', async () => {
        openTalkPage()
        emit(results, { item: 3 })
        const dispatch = newDispatch()
        const live = () => stateWith({ liveUserVotes: true })

        // Mount, unmount, mount again in the same task
        getVoteResult('t1')(asDispatch(dispatch), live, undefined)?.()
        const unsubscribe = getVoteResult('t1')(
            asDispatch(dispatch),
            live,
            undefined
        )
        await flush()
        emit(results, { item: 4 })

        expect(listenerPaths()).toEqual([results])
        expect(firestore.unsubscribed).toEqual([])
        expect(payloads(dispatch).at(-1)).toEqual({ id: 't1', item: 4 })
        unsubscribe?.()
        await flush()
        expect(firestore.unsubscribed).toEqual([results])
    })

    it('reads the results once across the two effect runs of React StrictMode', async () => {
        openTalkPage()
        const dispatch = newDispatch()

        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({}),
            undefined
        )
        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({}),
            undefined
        )
        emit(results, { item: 3 })
        await flush()

        expect(listenerPaths()).toEqual([results])
        expect(readPaths()).not.toContain(results)
        expect(payloads(dispatch)).toEqual([
            { id: 't1', item: 3 },
            { id: 't1', item: 3 },
        ])
    })

    it('listens on its own without a prefetched listener', () => {
        const dispatch = newDispatch()
        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({ liveUserVotes: true }),
            undefined
        )
        emit(results, { item: 2 })

        expect(payloads(dispatch)).toEqual([{ id: 't1', item: 2 }])
    })
})
