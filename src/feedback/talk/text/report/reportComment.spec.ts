import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reportComment } from './reportComment'

const callable = vi.hoisted(() => vi.fn())
vi.mock('../../../../firebase.ts', () => ({
    functions: { reportComment: callable },
}))

const comment = { projectId: 'p1', talkId: 't1', voteId: 'v1' }

describe('reportComment', () => {
    beforeEach(() => {
        callable.mockReset()
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
    })

    it.each(['sent', 'alreadyReported', 'quotaReached'])(
        'sends the ids only and returns the status %s',
        async (status) => {
            callable.mockResolvedValue({ data: { status } })

            await expect(reportComment(comment)).resolves.toBe(status)
            expect(callable).toHaveBeenCalledExactlyOnceWith(comment)
        }
    )

    it.each([
        ['notFound', { code: 'functions/not-found' }],
        ['unreachable', { code: 'functions/failed-precondition' }],
        ['failed', { code: 'functions/unavailable' }],
        ['failed', new Error('The SDK failed to load')],
    ])('returns %s for %o', async (outcome, error) => {
        callable.mockRejectedValue(error)

        await expect(reportComment(comment)).resolves.toBe(outcome)
    })
})
