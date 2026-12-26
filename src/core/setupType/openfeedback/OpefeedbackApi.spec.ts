import { beforeEach, describe, expect, it, vi } from 'vitest'

// A Firestore reference is its path here; a read resolves with the documents
// of `firestore.docs`, or rejects while `firestore.failing` holds the path.
const firestore = vi.hoisted(() => ({
    docs: {} as Record<string, { id: unknown; title: string }[]>,
    failing: new Set<string>(),
    reads: [] as string[],
}))

vi.mock('../../../firebase.ts', () => ({ fireStoreMainInstance: 'main' }))
vi.mock('firebase/firestore', () => {
    const read = (path: string) => {
        firestore.reads.push(path)
        return firestore.failing.has(path)
            ? Promise.reject(new Error(`unavailable: ${path}`))
            : Promise.resolve(firestore.docs[path] ?? [])
    }
    return {
        doc: (parent: string, ...segments: string[]) =>
            [parent, ...segments].join('/'),
        collection: (parent: string, name: string) => `${parent}/${name}`,
        getDocs: (path: string) =>
            read(path).then((docs) => ({
                metadata: { fromCache: false },
                forEach: (callback: (doc: unknown) => void) =>
                    docs.forEach((data) =>
                        callback({ id: data.id, data: () => data })
                    ),
            })),
        getDoc: (path: string) =>
            read(path).then((docs) => ({
                id: path.split('/').pop(),
                exists: () => docs.length > 0,
                data: () => docs[0],
            })),
    }
})

const { OpenfeedbackApi } = await import('./OpefeedbackApi')

const talks = 'public/projects/p1/talks'
const speakers = 'public/projects/p1/speakers'
const talk = 'public/projects/p1/talks/t1'

beforeEach(() => {
    firestore.docs = {
        [talks]: [{ id: 't1', title: 'First' }],
        [speakers]: [{ id: 's1', title: 'Ada' }],
        [talk]: [{ id: 't1', title: 'First' }],
    }
    firestore.failing.clear()
    firestore.reads = []
})

describe('OpenfeedbackApi', () => {
    it('reads from the Firestore instance it is given, the main one by default', async () => {
        await new OpenfeedbackApi('p1').getSpeakers()
        await new OpenfeedbackApi('p1', 'public' as never).getSpeakers()

        expect(firestore.reads).toEqual(['main/projects/p1/speakers', speakers])
    })

    it('resolves with the prefetched talks and speakers, then reads them again', async () => {
        const api = new OpenfeedbackApi('p1', 'public' as never)
        api.prefetch({})
        expect(firestore.reads).toEqual([talks, speakers])

        await expect(api.getTalks()).resolves.toEqual({
            t1: { id: 't1', title: 'First' },
        })
        await expect(api.getSpeakers()).resolves.toEqual({
            s1: { id: 's1', title: 'Ada' },
        })
        expect(firestore.reads).toEqual([talks, speakers])

        // A later load (another visit of the talk list) reads them again
        firestore.docs[talks] = [{ id: 't2', title: 'Second' }]
        await expect(api.getTalks()).resolves.toEqual({
            t2: { id: 't2', title: 'Second' },
        })
        expect(firestore.reads).toEqual([talks, speakers, talks])
    })

    it('prefetches the talk of a talk page instead of all the talks', async () => {
        const api = new OpenfeedbackApi('p1', 'public' as never)
        api.prefetch({ talkId: 't1' })
        expect(firestore.reads).toEqual([talk, speakers])

        await expect(api.getTalk('t1')).resolves.toEqual({
            t1: { id: 't1', title: 'First' },
        })
        expect(firestore.reads).toEqual([talk, speakers])
    })

    it('identifies a talk by its document, not by an id stored in it', async () => {
        firestore.docs[talk] = [{ id: 12, title: 'First' }]

        await expect(
            new OpenfeedbackApi('p1', 'public' as never).getTalk('t1')
        ).resolves.toEqual({ t1: { id: 't1', title: 'First' } })
    })

    it('reads again what failed to prefetch', async () => {
        const api = new OpenfeedbackApi('p1', 'public' as never)
        firestore.failing.add(talks)
        api.prefetch({})
        firestore.failing.clear()

        await expect(api.getTalks()).resolves.toEqual({
            t1: { id: 't1', title: 'First' },
        })
        expect(firestore.reads).toEqual([talks, speakers, talks])
    })

    it('rejects when the read made again fails too', async () => {
        const api = new OpenfeedbackApi('p1', 'public' as never)
        firestore.failing.add(talks)
        api.prefetch({})

        await expect(api.getTalks()).rejects.toThrow('unavailable')
    })
})
