import { describe, expect, it, vi } from 'vitest'
import { loadOnce } from './loadOnce'

describe('loadOnce', () => {
    it('loads once for every call', async () => {
        const load = vi.fn().mockResolvedValue('module')
        const get = loadOnce(load)

        await expect(Promise.all([get(), get()])).resolves.toEqual([
            'module',
            'module',
        ])
        await expect(get()).resolves.toBe('module')
        expect(load).toHaveBeenCalledTimes(1)
    })

    it('loads again after a failure', async () => {
        const load = vi
            .fn()
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValue('module')
        const get = loadOnce(load)

        await expect(get()).rejects.toThrow('offline')
        await expect(get()).resolves.toBe('module')
        expect(load).toHaveBeenCalledTimes(2)
    })
})
