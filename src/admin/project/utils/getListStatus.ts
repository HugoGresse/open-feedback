export type ListStatus = 'loading' | 'error' | 'empty' | 'noMatch' | 'filled'

interface ListState {
    isLoaded: boolean
    hasError: boolean
    /** Items without the search filter. */
    totalCount: number
    /** Items left by the search filter. */
    visibleCount: number
}

/** Items already there win over a refresh that is pending or failed. */
export const getListStatus = ({
    isLoaded,
    hasError,
    totalCount,
    visibleCount,
}: ListState): ListStatus => {
    if (visibleCount > 0) return 'filled'
    if (totalCount > 0) return 'noMatch'
    if (hasError) return 'error'
    return isLoaded ? 'empty' : 'loading'
}
