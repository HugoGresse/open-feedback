import { beforeEach, describe, expect, it, vi } from 'vitest'
import firebaseFunctionsTest from 'firebase-functions-test'
import { refreshVoteSummary } from './refreshVoteSummary'

const fake = vi.hoisted(() => ({
    docs: {} as Record<string, Record<string, unknown>>,
    getFreshVoteSummary: vi.fn(),
}))

vi.mock('../helpers/refreshVoteSummary', () => ({
    getFreshVoteSummary: fake.getFreshVoteSummary,
}))

vi.mock('firebase-admin', () => {
    const doc = (path: string) => ({
        get: async () => ({
            id: path.split('/').at(-1),
            exists: path in fake.docs,
            data: () => fake.docs[path],
        }),
    })
    return {
        firestore: () => ({
            doc,
            collection: (name: string) => ({
                doc: (id: string) => doc(`${name}/${id}`),
            }),
        }),
    }
})

const summary = { summary: {}, computedAt: 1 }

const callRefresh = async (data: unknown, uid: string | null = 'owner') =>
    firebaseFunctionsTest().wrap(refreshVoteSummary)({
        data,
        auth: uid ? { uid, token: {} } : undefined,
    } as never)

beforeEach(() => {
    fake.docs = {
        'projects/p1': {
            owner: 'owner',
            members: ['owner', 'member'],
            organizationId: 'org1',
        },
        'organizations/org1': { viewerUserIds: ['viewer'] },
        'admins/users/admins/superAdmin': {},
    }
    fake.getFreshVoteSummary.mockReset().mockResolvedValue(summary)
})

describe('refreshVoteSummary', () => {
    it.each(['owner', 'member', 'viewer', 'superAdmin'])(
        'returns the summary to the %s',
        async (uid) => {
            await expect(callRefresh({ projectId: 'p1' }, uid)).resolves.toBe(
                summary
            )
            expect(fake.getFreshVoteSummary.mock.calls[0][1]).toMatchObject({
                id: 'p1',
            })
        }
    )

    it('returns the summary of an event without organization', async () => {
        fake.docs['projects/p1'] = { owner: 'owner', members: ['owner'] }

        await expect(callRefresh({ projectId: 'p1' })).resolves.toBe(summary)
        await expect(
            callRefresh({ projectId: 'p1' }, 'viewer')
        ).rejects.toMatchObject({ code: 'permission-denied' })
    })

    it.each([
        ['a stranger', { projectId: 'p1' }, 'stranger', 'permission-denied'],
        ['a signed out user', { projectId: 'p1' }, null, 'unauthenticated'],
        [
            'a path to another doc',
            { projectId: 'x/userVotes/p1' },
            'owner',
            'invalid-argument',
        ],
        ['no data', null, 'owner', 'invalid-argument'],
        ['an unknown event', { projectId: 'p2' }, 'owner', 'not-found'],
    ])('refuses %s without reading the votes', async (_, data, uid, code) => {
        await expect(callRefresh(data, uid)).rejects.toMatchObject({ code })
        expect(fake.getFreshVoteSummary).not.toHaveBeenCalled()
    })
})
