import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VoteSummary } from '../../../../functions/src/helpers/voteSummary.ts'
import type { AppDispatch, RootState } from '../../../store'
import type { DashboardAction } from './dashboardActionTypes'
import {
    type AdminDashboardState,
    adminDashboardReducer,
} from './dashboardReducer'
import { getVoteSummary } from './voteSummaryActions'

const fake = vi.hoisted(() => ({
    projectId: 'p1' as string | null,
    getDoc: vi.fn(),
    getDocsFromServer: vi.fn(),
    refreshVoteSummary: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    doc: (_db: unknown, ...segments: string[]) => segments.join('/'),
    getDoc: fake.getDoc,
    getDocsFromServer: fake.getDocsFromServer,
    limit: vi.fn(),
    orderBy: vi.fn(),
    query: (_base: unknown, ...constraints: unknown[]) => constraints,
    startAfter: (snapshot: unknown) => ({ startAfter: snapshot }),
    Timestamp: class {},
}))
vi.mock('../../../firebase.ts', () => ({
    fireStoreMainInstance: {},
    functions: { refreshVoteSummary: fake.refreshVoteSummary },
}))
vi.mock('../core/projectSelectors', () => ({
    getSelectedProjectIdSelector: () => fake.projectId,
    getSelectedProjectSelector: () => ({ voteItems: [{ id: 'fun' }] }),
}))

const MINUTE = 60 * 1000
const voteSnapshot = (userId: string) => ({
    data: () => ({
        status: 'active',
        userId,
        voteItemId: 'fun',
        createdAt: 'forged',
    }),
})
const missingFunction = Object.assign(new Error('internal'), {
    code: 'functions/internal',
})

const summaryOf = (voterCount: number): VoteSummary => ({
    voterCount,
    voteCountByItem: {},
    votesByQuarterHour: [],
})

const mockStoredSummary = (minutesAgo: number) =>
    fake.getDoc.mockResolvedValue({
        data: () => ({
            computedAt: { toMillis: () => Date.now() - minutesAgo * MINUTE },
            summary: JSON.stringify(summaryOf(1)),
        }),
    })

/** The states the page goes through. */
const load = async (
    initialState?: AdminDashboardState
): Promise<AdminDashboardState[]> => {
    const states: AdminDashboardState[] = []
    const dispatch = ((action: DashboardAction) => {
        states.push(
            adminDashboardReducer(states.at(-1) ?? initialState, action)
        )
    }) as AppDispatch
    await getVoteSummary()(dispatch, () => ({}) as RootState, undefined)
    return states
}
const shownState: AdminDashboardState = {
    data: {
        talkVotes: {},
        voteSummary: { summary: summaryOf(42), computedAt: 0 },
    },
    talkVotesLoaded: true,
    talkVotesError: null,
    voteSummaryLoading: false,
    voteSummaryError: null,
}
const voterCountOf = (state?: AdminDashboardState) =>
    state?.data.voteSummary?.summary.voterCount

beforeEach(() => {
    fake.projectId = 'p1'
    fake.getDoc.mockReset().mockResolvedValue({ data: () => undefined })
    fake.getDocsFromServer
        .mockReset()
        .mockResolvedValue({ docs: [voteSnapshot('u1')] })
    fake.refreshVoteSummary.mockReset().mockResolvedValue({
        data: { summary: summaryOf(2), computedAt: Date.now() },
    })
})

describe('getVoteSummary', () => {
    it('only reads the stored summary when it is recent', async () => {
        mockStoredSummary(5)

        expect(voterCountOf((await load()).at(-1))).toBe(1)
        expect(fake.getDoc).toHaveBeenCalledExactlyOnceWith(
            'projects/p1/private/voteSummary'
        )
        expect(fake.refreshVoteSummary).not.toHaveBeenCalled()
    })

    it('shows an old summary while the function refreshes it', async () => {
        mockStoredSummary(20)

        expect((await load()).map(voterCountOf)).toEqual([undefined, 1, 2])
        expect(fake.refreshVoteSummary).toHaveBeenCalledExactlyOnceWith({
            projectId: 'p1',
        })
        expect(fake.getDocsFromServer).not.toHaveBeenCalled()
    })

    it.each([
        ['does not exist', async () => ({ data: () => undefined })],
        [
            'cannot be read',
            async () => {
                throw new Error('permission-denied')
            },
        ],
    ])('asks the function when the stored summary %s', async (_, stored) => {
        fake.getDoc.mockImplementation(stored)

        const state = (await load()).at(-1)

        expect(voterCountOf(state)).toBe(2)
        expect(state?.voteSummaryError).toBeNull()
    })

    it('keeps the old summary when the refresh fails', async () => {
        mockStoredSummary(20)
        fake.refreshVoteSummary.mockRejectedValue(missingFunction)

        const state = (await load()).at(-1)

        expect(voterCountOf(state)).toBe(1)
        expect(state?.voteSummaryError).toContain('internal')
        expect(fake.getDocsFromServer).not.toHaveBeenCalled()
    })

    it('counts the votes itself when the function is not deployed', async () => {
        fake.refreshVoteSummary.mockRejectedValue(missingFunction)

        const state = (await load()).at(-1)

        expect(state?.data.voteSummary?.summary).toEqual({
            voterCount: 1,
            voteCountByItem: { fun: 1 },
            votesByQuarterHour: [],
        })
        expect(state?.voteSummaryError).toBeNull()
    })

    it('counts the votes of every page', async () => {
        const firstPage = Array.from({ length: 2000 }, (_, index) =>
            voteSnapshot(`u${index}`)
        )
        fake.refreshVoteSummary.mockRejectedValue(missingFunction)
        fake.getDocsFromServer
            .mockResolvedValueOnce({ docs: firstPage })
            .mockResolvedValueOnce({ docs: [voteSnapshot('last')] })

        const state = (await load()).at(-1)

        expect(state && voterCountOf(state)).toBe(2001)
        expect(fake.getDocsFromServer.mock.calls.slice(1)).toEqual([
            [[{ startAfter: firstPage.at(-1) }]],
        ])
    })

    it('reports an error when nothing can be loaded', async () => {
        fake.refreshVoteSummary.mockRejectedValue(missingFunction)
        fake.getDocsFromServer.mockRejectedValue(new Error('permission-denied'))

        const state = (await load()).at(-1)

        expect(state?.data.voteSummary).toBeNull()
        expect(state?.voteSummaryError).toContain('permission-denied')
    })

    it('does not read every vote when the function is only busy', async () => {
        fake.refreshVoteSummary.mockRejectedValue(
            Object.assign(new Error('busy'), {
                code: 'functions/deadline-exceeded',
            })
        )

        expect((await load()).at(-1)?.voteSummaryError).toContain('busy')
        expect(fake.getDocsFromServer).not.toHaveBeenCalled()
    })

    it('drops the figures of before a votes reset', async () => {
        const [, afterStoredRead] = await load(shownState)

        expect(afterStoredRead.data.voteSummary).toBeNull()
        expect(afterStoredRead.voteSummaryLoading).toBe(true)
    })

    it('keeps the figures and the error when it retries offline', async () => {
        const offline = new Error('offline')
        fake.getDoc.mockRejectedValue(offline)
        fake.refreshVoteSummary.mockRejectedValue(missingFunction)
        fake.getDocsFromServer.mockRejectedValue(offline)

        const states = await load(shownState)

        expect(states.map(voterCountOf)).toEqual([42, 42])
        expect(states.at(-1)?.voteSummaryError).toContain('offline')
    })

    it('tells that the figures are being refreshed', async () => {
        mockStoredSummary(20)

        expect(
            (await load()).map(({ voteSummaryLoading }) => voteSummaryLoading)
        ).toEqual([true, true, false])
    })

    it('ignores the answer once another event is selected', async () => {
        fake.refreshVoteSummary.mockImplementation(async () => {
            fake.projectId = 'p2'
            return { data: { summary: summaryOf(2), computedAt: Date.now() } }
        })

        expect((await load()).map(voterCountOf)).toEqual([undefined, undefined])
    })
})
