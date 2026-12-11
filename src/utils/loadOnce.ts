/**
 * Memoizes an async load (a dynamic import): every call shares the first
 * call's promise, unless it rejected, then the next call loads again. A
 * network error or a chunk gone after a deploy is not kept for the page's
 * lifetime.
 */
export const loadOnce = <T>(load: () => Promise<T>): (() => Promise<T>) => {
    let loading: Promise<T> | null = null
    return () => {
        loading ??= load().catch((error: unknown) => {
            loading = null
            throw error
        })
        return loading
    }
}
