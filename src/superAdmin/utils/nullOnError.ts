/**
 * Runs a load and resolves to null if it fails (logged), so one failed read
 * does not stop the loading of the other rows.
 */
export const nullOnError = async <T>(
    load: () => Promise<T>,
    // biome-ignore lint/suspicious/noConsole: intentional log
    log: (error: unknown) => void = console.error
): Promise<T | null> => {
    try {
        return await load()
    } catch (error) {
        log(error)
        return null
    }
}
