import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reportComment } from './reportComment'

const callable = vi.hoisted(() => vi.fn())
vi.mock('../../../../firebase.ts', () => ({
    functions: { reportComment: callable },
}))

describe('reportComment', () => {
    beforeEach(() => {
        callable.mockReset()
        vi.spyOn(console, 'error').mockReset()
    })

    it.each(['sent', 'alreadyReported'])(
        'sends the ids only and returns the status %s',
        async (status) => {
            callable.mockResolvedValue({ data: { status } })

            await expect(reportComment('p1', 'v1')).resolves.toBe(status)
            expect(callable).toHaveBeenCalledExactlyOnceWith({
                projectId: 'p1',
                voteId: 'v1',
            })
        }
    )

    it('returns failed when the function or its SDK fails', async () => {
        callable.mockRejectedValue(new Error('unavailable'))

        await expect(reportComment('p1', 'v1')).resolves.toBe('failed')
    })
})
