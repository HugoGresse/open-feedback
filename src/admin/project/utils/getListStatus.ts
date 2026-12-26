export type ListStatus = 'loading' | 'error' | 'empty' | 'noMatch' | 'filled'

interface ListState {
    /** A load is running, the first one or a later one. */
    isLoading: boolean
    /** A load succeeded already. */
    isLoaded: boolean
    hasError: boolean
    /** Items without the search filter. */
    totalCount: number
    /** Items left by the search filter. */
    visibleCount: number
}

export const getListStatus = ({
    isLoading,
    isLoaded,
    hasError,
    totalCount,
    visibleCount,
}: ListState): ListStatus => {
    // Never loaded: items added since are not the whole list
    if (hasError && !isLoaded) return isLoading ? 'loading' : 'error'
    if (visibleCount > 0) return 'filled'
    if (totalCount > 0) return 'noMatch'
    if (isLoading || !isLoaded) return 'loading'
    return hasError ? 'error' : 'empty'
}
