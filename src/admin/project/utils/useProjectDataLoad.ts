import { useCallback, useEffect, useState } from 'react'
import { type AppThunk, useAppDispatch, useAppSelector } from '../../../store'
import { isProjectApiInitSelector } from '../core/projectSelectors'

export interface ProjectDataLoad {
    isLoading: boolean
    onRetry: () => Promise<void>
}

/**
 * Loads what a page needs once the project API is ready. `isLoading` is true
 * from the first render. `loadPage` must keep the same reference.
 */
export const useProjectDataLoad = (
    loadPage: () => AppThunk<Promise<unknown>>
): ProjectDataLoad => {
    const dispatch = useAppDispatch()
    const isProjectApiInit = useAppSelector(isProjectApiInitSelector)
    const [isLoading, setLoading] = useState(true)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            await dispatch(loadPage())
        } finally {
            setLoading(false)
        }
    }, [dispatch, loadPage])

    useEffect(() => {
        if (isProjectApiInit) {
            void load()
        }
    }, [isProjectApiInit, load])

    return { isLoading, onRetry: load }
}
