/**
 * Resolves once the main thread is idle (at the latest after 2 s), so work
 * that is not needed to render does not compete with it. It does not wait
 * for the page `load` event, which images on a slow network can hold back.
 */
export const whenIdle = (): Promise<void> =>
    new Promise((resolve) => {
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(() => resolve(), { timeout: 2000 })
        } else {
            // Safari
            setTimeout(resolve, 1000)
        }
    })
