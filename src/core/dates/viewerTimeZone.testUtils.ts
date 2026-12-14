import { afterEach, beforeEach } from 'vitest'

/**
 * Runs the tests of the current block with the viewer (the process) in that
 * IANA time zone: Date and Intl follow `process.env.TZ`.
 */
export const useViewerTimeZone = (timeZone: string) => {
    let originalTimeZone: string | undefined
    beforeEach(() => {
        originalTimeZone = process.env.TZ
        process.env.TZ = timeZone
    })
    afterEach(() => {
        if (originalTimeZone === undefined) delete process.env.TZ
        else process.env.TZ = originalTimeZone
    })
}

/** The viewer's IANA time zone, as Intl resolves it. */
export const getViewerTimeZone = () =>
    Intl.DateTimeFormat().resolvedOptions().timeZone
