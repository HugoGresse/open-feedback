import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TFunction } from 'i18next'

const store = vi.hoisted(() => ({
    docs: {} as Record<string, object>,
    onDelete: (_paths: string[]) => {},
    onList: (_path: string) => {},
}))
vi.mock('../../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('firebase/firestore', () => {
    const path = (_db: unknown, ...segments: string[]) => segments.join('/')
    const remove = (paths: string[]) => {
        for (const docPath of paths) {
            delete store.docs[docPath]
        }
        store.onDelete(paths)
    }
    return {
        collection: path,
        doc: path,
        getDoc: async (docPath: string) => ({
            data: () => store.docs[docPath],
        }),
        getDocs: async (collectionPath: string) => {
            const docs = Object.keys(store.docs)
                .filter((docPath) => docPath.startsWith(`${collectionPath}/`))
                .map((docPath) => ({ id: docPath.split('/').pop() }))
            store.onList(collectionPath)
            return {
                forEach: (callback: (doc: { id?: string }) => void) =>
                    docs.forEach(callback),
            }
        },
        deleteDoc: async (docPath: string) => remove([docPath]),
        writeBatch: () => {
            const paths: string[] = []
            return {
                delete: (docPath: string) => paths.push(docPath),
                commit: async () => remove(paths),
            }
        },
    }
})

import { resetProjectVotes } from './resetProjectVotes'

const PROJECT = 'projects/p1'
const PUBLIC = `${PROJECT}/sessionVotes`
const PRIVATE = `${PROJECT}/privateSessionVotes`
const t = ((key: string) => key) as unknown as TFunction

const reset = (progressUpdates?: (total: number, deleted?: number) => void) =>
    resetProjectVotes('p1', t, progressUpdates)(
        vi.fn(),
        vi.fn(),
        undefined as never
    )

describe('resetProjectVotes', () => {
    beforeEach(() => {
        store.onDelete = () => {}
        store.onList = () => {}
        store.docs = {
            [PROJECT]: {},
            [`${PROJECT}/talks/t1`]: {},
            [`${PROJECT}/userVotes/v1`]: {},
            [`${PROJECT}/userVotes/v2`]: {},
            [`${PUBLIC}/t1`]: {},
        }
    })

    it('deletes every vote and nothing else', async () => {
        const progressUpdates = vi.fn()

        await expect(reset(progressUpdates)).resolves.toBe(true)

        expect(Object.keys(store.docs)).toEqual([
            PROJECT,
            `${PROJECT}/talks/t1`,
        ])
        expect(progressUpdates).toHaveBeenLastCalledWith(3, 3)
    })

    it('does not touch the private votes of an event which never had any', async () => {
        const deleted: string[] = []
        store.onDelete = (paths) => deleted.push(...paths)

        await reset()

        expect(deleted.filter((path) => path.startsWith(PRIVATE))).toEqual([])
    })

    describe('when the setting is switched during the reset', () => {
        const move = (from: string, to: string) => {
            if (store.docs[`${from}/t2`]) {
                store.docs[`${to}/t2`] = store.docs[`${from}/t2`]
                delete store.docs[`${from}/t2`]
            }
        }
        const isUserVote = (path: string) => path.includes('/userVotes/')

        it.each([
            { name: 'private', before: { privateComments: false } },
            { name: 'private for the first time', before: {} },
        ])('deletes the comments made $name', async ({ before }) => {
            store.docs[PROJECT] = before
            store.docs[`${PUBLIC}/t2`] = { text: {} }
            store.onDelete = ([path]) => {
                if (isUserVote(path)) {
                    store.docs[PROJECT] = { privateComments: true }
                    store.docs[`${PRIVATE}/t2`] = { text: {} }
                }
            }

            await reset()

            expect(Object.keys(store.docs)).toEqual([
                PROJECT,
                `${PROJECT}/talks/t1`,
            ])
        })

        it.each([
            { name: 'private', isPrivateAtTheEnd: true, to: PRIVATE },
            {
                name: 'private, then public',
                isPrivateAtTheEnd: false,
                to: PUBLIC,
            },
        ])(
            'deletes the comments made $name for the first time while the talks are deleted',
            async ({ isPrivateAtTheEnd, to }) => {
                store.docs[`${PUBLIC}/t2`] = { text: {} }
                store.onDelete = ([path]) => {
                    if (path === `${PUBLIC}/t2`) {
                        store.docs[PROJECT] = {
                            privateComments: isPrivateAtTheEnd,
                        }
                        store.docs[`${to}/t2`] = { text: {} }
                    }
                }

                await reset()

                expect(Object.keys(store.docs)).toEqual([
                    PROJECT,
                    `${PROJECT}/talks/t1`,
                ])
            }
        )

        it('deletes the comments made public', async () => {
            store.docs[PROJECT] = { privateComments: true }
            store.docs[`${PRIVATE}/t2`] = { text: {} }
            store.onDelete = ([path]) => {
                if (isUserVote(path)) {
                    store.docs[PROJECT] = { privateComments: false }
                    move(PRIVATE, PUBLIC)
                }
            }

            await reset()

            expect(Object.keys(store.docs)).toEqual([
                PROJECT,
                `${PROJECT}/talks/t1`,
            ])
        })

        it('misses no talk moved between the two lists', async () => {
            store.docs[PROJECT] = { privateComments: true }
            store.docs[`${PRIVATE}/t2`] = { text: {} }
            store.onList = (path) => {
                if (path === PRIVATE || path === PUBLIC) {
                    move(PRIVATE, PUBLIC)
                }
            }

            await reset()

            expect(Object.keys(store.docs)).toEqual([
                PROJECT,
                `${PROJECT}/talks/t1`,
            ])
        })
    })
})
