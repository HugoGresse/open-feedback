import { useCallback, useEffect, useState } from 'react'
import {
    type DocumentData,
    getDocs,
    type Query,
    type QuerySnapshot,
} from 'firebase/firestore'

export type UseQueryResult<T = unknown> = {
    isLoading: boolean
    load: () => void
    error: string
    isError: boolean
    data: T | null
    loaded: boolean
}

// The documents are cast to T: callers state the shape of the collection.
export const useFirestoreCollection = <T>(
    query: Query,
    requestId: string
): UseQueryResult<T[]> => {
    const [isLoading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [data, setData] = useState<T[]>()

    const isError = error !== ''

    const docTransformer = (querySnapshot: QuerySnapshot<DocumentData>) => {
        setData(
            querySnapshot.docs.map((doc: DocumentData) => ({
                ...(doc.data() as T),
                // The document id wins over a stored `id` field
                id: doc.id,
            }))
        )
    }

    const load = useCallback(() => {
        setData([])
        setLoading(true)
        // A new load must not keep showing the error of the previous one
        setError('')

        try {
            getDocs(query)
                .then((querySnapshot) => {
                    docTransformer(querySnapshot)
                })
                .catch((error) => {
                    setLoading(false)
                    setError(error.message)
                })
                .finally(() => {
                    setLoading(false)
                })
        } catch (error: unknown) {
            setLoading(false)
            setError(error instanceof Error ? error.message : `${error}`)
        }
    }, [requestId])

    useEffect(() => {
        return load()
    }, [load])

    return {
        isLoading,
        load,
        error,
        isError,
        data: data || null,
        loaded: data !== undefined,
    }
}
