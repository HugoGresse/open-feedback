import { describe, expect, test, vi } from 'vitest'
import { nullOnError } from './nullOnError'

describe('nullOnError', () => {
    test('resolves to the loaded value, 0 included', async () => {
        expect(await nullOnError(() => Promise.resolve(0))).toBe(0)
    })

    test('resolves to null and logs when the load rejects', async () => {
        const error = new Error('unavailable')
        const log = vi.fn()

        expect(await nullOnError(() => Promise.reject(error), log)).toBeNull()
        expect(log).toHaveBeenCalledWith(error)
    })

    test('resolves to null when the load throws synchronously', async () => {
        const log = vi.fn()

        expect(
            await nullOnError(() => {
                throw new TypeError('bad config')
            }, log)
        ).toBeNull()
        expect(log).toHaveBeenCalledOnce()
    })
})
