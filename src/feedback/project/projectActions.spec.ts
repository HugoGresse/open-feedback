import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../store'

// A Firestore reference is its path. getDoc resolves when the test resolves
// it, onSnapshot calls back when the test emits on the path.
const firestore = vi.hoisted(() => {
    type Deferred = {
        path: string
        resolve: (data: object | undefined) => void
        reject: (error: Error) => void
    }
    return {
        reads: [] as Deferred[],
        listeners: new Map<string, (snapshot: unknown) => void>(),
        unsubscribed: [] as string[],
    }
})
const snapshot = (path: string, data: object | undefined) => ({
    id: path.split('/').pop(),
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
    onSnapshot: (path: string, onNext: (snapshot: unknown) => void) => {
        firestore.listeners.set(path, onNext)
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
    firestore.listeners.clear()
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
            'public/projects/p1/sessionVotes/t1',
            'public/projects/p1',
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
        expect(readPaths()).toHaveLength(4)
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

    const openTalkPage = () => {
        getProject('p1', { talkId: 't1' })(
            asDispatch(newDispatch()),
            () => ({}) as RootState,
            undefined
        )
        return read(results)
    }

    it('takes over the prefetched results without reading them again', async () => {
        const prefetched = openTalkPage()
        const dispatch = newDispatch()

        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({}),
            undefined
        )
        prefetched.resolve({ item: 3 })
        await flush()

        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ payload: { id: 't1', item: 3 } })
        )
        expect(readPaths().filter((path) => path === results)).toHaveLength(1)
    })

    it('reads the results again when the prefetch failed', async () => {
        const prefetched = openTalkPage()
        const dispatch = newDispatch()

        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({}),
            undefined
        )
        prefetched.reject(new Error('offline'))
        await flush()
        firestore.reads.at(-1)!.resolve({ item: 1 })
        await flush()

        expect(readPaths().filter((path) => path === results)).toHaveLength(2)
        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ payload: { id: 't1', item: 1 } })
        )
    })

    it('reads the results of another talk than the prefetched one', () => {
        openTalkPage()
        getVoteResult('t2')(
            asDispatch(newDispatch()),
            () => stateWith({}),
            undefined
        )

        expect(readPaths()).toContain('public/projects/p1/sessionVotes/t2')
    })

    it('shows the prefetched results until the live ones arrive', async () => {
        const prefetched = openTalkPage()
        const dispatch = newDispatch()

        const unsubscribe = getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({ liveUserVotes: true }),
            undefined
        )
        prefetched.resolve({ item: 3 })
        await flush()
        firestore.listeners.get(results)!(snapshot(results, { item: 4 }))

        expect(dispatch.mock.calls.map(([action]) => action.payload)).toEqual([
            { id: 't1', item: 3 },
            { id: 't1', item: 4 },
        ])
        unsubscribe?.()
        expect(firestore.unsubscribed).toEqual([results])
    })

    it('ignores prefetched results older than the live ones', async () => {
        const prefetched = openTalkPage()
        const dispatch = newDispatch()

        getVoteResult('t1')(
            asDispatch(dispatch),
            () => stateWith({ liveUserVotes: true }),
            undefined
        )
        firestore.listeners.get(results)!(snapshot(results, { item: 4 }))
        prefetched.resolve({ item: 3 })
        await flush()

        expect(dispatch.mock.calls.map(([action]) => action.payload)).toEqual([
            { id: 't1', item: 4 },
        ])
    })
})
