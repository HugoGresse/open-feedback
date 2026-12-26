import { afterEach, expect, it, vi } from 'vitest'
import { JsonUrlApi } from './JsonUrlApi'

afterEach(() => {
    vi.unstubAllGlobals()
})

it('reads the file again after a malformed one', async () => {
    const files = [
        { sessions: { t1: null } },
        { sessions: { t1: { id: 't1', title: 'Talk' } } },
    ]
    vi.stubGlobal('fetch', async () => Response.json(files.shift()))
    const api = new JsonUrlApi({ jsonUrl: 'https://example.com/event.json' })

    await expect(api.getTalks()).rejects.toThrow()
    await expect(api.getTalks()).resolves.toEqual({
        t1: { id: 't1', title: 'Talk' },
    })
})
