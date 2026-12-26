const FETCH_TIMEOUT_MS = 10_000
const MAX_BYTES = 4 * 1024 * 1024

/**
 * For a URL chosen by a user: a slow or endless answer must not use up the
 * time or the memory of the function.
 */
export const fetchJson = async (url: string): Promise<unknown> => {
    const response = await fetch(url, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!response.ok || !response.body) {
        await response.body?.cancel()
        throw new Error(`The server answered ${response.status}`)
    }
    const chunks: Uint8Array[] = []
    let size = 0
    for await (const chunk of response.body) {
        size += chunk.length
        if (size > MAX_BYTES) {
            throw new Error('The answer is too large')
        }
        chunks.push(chunk)
    }
    return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks)))
}
