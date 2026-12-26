import * as admin from 'firebase-admin'
import { vi } from 'vitest'

// test().firestore.makeDocumentSnapshot
export const makeDocumentSnapshot = (
    data: Record<string, unknown> | null,
    _path: string
) => {
    return {
        ...data,
        data: () => data,
    }
}

// Used for specific event ... in tests
export const makeDocumentSnapshot2 = (
    data: Record<string, unknown> | null,
    _path: string
) => {
    return {
        data: data,
    }
}

export const getFirestoreMocksAndInit = () => {
    const collection = vi.fn((_path: string) => {
        return {
            where,
            limit,
            doc,
        }
    })

    const doc = vi.fn(() => {
        return {
            get,
            set,
            update,
            onSnapshot,
        }
    })

    const where: (
        firstTerm: string,
        operator: string,
        secondTerm: string
    ) => {
        get: () => Promise<unknown>
        set: () => Promise<unknown>
        update: () => Promise<unknown>
        onSnapshot: () => Promise<unknown>
    } = vi.fn(() => {
        return {
            where,
            limit,
            get,
            set,
            update,
            onSnapshot,
        }
    })

    const limit = vi.fn((_limitCount: number) => {
        return {
            get,
            set,
            update,
            onSnapshot,
        }
    })

    const get = vi.fn((): Promise<unknown> => Promise.resolve(true))
    const set = vi.fn((): Promise<unknown> => Promise.resolve(true))
    const update = vi.fn((): Promise<unknown> => Promise.resolve(true))
    const onSnapshot = vi.fn((): Promise<unknown> => Promise.resolve(true))

    interface Transaction {
        get: (ref: { get: () => Promise<unknown> }) => Promise<unknown>
        update: (
            ref: { update: (data: unknown) => Promise<unknown> },
            data: unknown
        ) => void
    }
    const runTransaction = async (
        callback: (transaction: Transaction) => Promise<unknown>
    ) => {
        const writes: (() => Promise<unknown>)[] = []
        const result = await callback({
            get: (ref) => ref.get(),
            update: (ref, data) => {
                writes.push(() => ref.update(data))
            },
        })
        // On commit, and none after one that fails
        for (const write of writes) {
            await write()
        }
        return result
    }

    const firestoreStub = vi.fn(() => ({
        collection,
        runTransaction,
        // Called by the test SDK to turn event data into a snapshot. Empty
        // data comes as the document name alone: a missing document.
        snapshot_: (
            proto: string | { fields: Record<string, { stringValue?: string }> }
        ) => {
            return {
                data: () => {
                    if (typeof proto === 'string') {
                        return undefined
                    }
                    const newObj: Record<string, string | undefined> = {}
                    Object.keys(proto.fields).forEach((key: string) => {
                        const field = proto.fields[key]
                        newObj[key] = field.stringValue
                    })

                    return newObj
                },
            }
        },
    }))

    replaceFirestoreByStub(firestoreStub)

    return {
        firestoreStub,
        collection,
        doc,
        where,
        get,
        set,
        update,
        onSnapshot,
    }
}

export const replaceFirestoreByStub = (stub: unknown) => {
    Object.defineProperty(admin, 'firestore', {
        get: () => stub,
        configurable: true,
    })
}

// The admin.auth() calls the functions make
export const getAuthMocksAndInit = () => {
    const getUser = vi.fn()
    const getUserByEmail = vi.fn()
    Object.defineProperty(admin, 'auth', {
        get: () => () => ({ getUser, getUserByEmail }),
        configurable: true,
    })
    return { getUser, getUserByEmail }
}
