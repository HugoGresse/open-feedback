import { randomUUID } from 'node:crypto'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { Project } from '../types/Project'
import { getFreshVoteSummary } from './refreshVoteSummary'
import { getVoteSummaryRef } from './voteSummaryStore'

const MINUTE = 60 * 1000
const minutesAgo = (minutes: number) =>
    Timestamp.fromMillis(Date.now() - minutes * MINUTE)

// Transactions and count queries need the emulator: started by `npm test` at
// the root of the repository, not by the one of functions/.
describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
    'getFreshVoteSummary',
    () => {
        const app = initializeApp(
            { projectId: 'demo-vote-summary' },
            'refreshVoteSummary.spec'
        )
        const db = getFirestore(app)
        const wait = { pollMs: 20, maxWaitMs: 2000 }
        let project: Project

        const userVotes = () =>
            db.collection('projects').doc(project.id).collection('userVotes')
        const summaryRef = () => getVoteSummaryRef(db, project.id)
        const refresh = () => getFreshVoteSummary(db, project, wait)
        const makeStale = () =>
            summaryRef().update({ computedAt: minutesAgo(20) })
        const addVote = (vote: Record<string, unknown> = {}) =>
            userVotes().add({
                status: 'active',
                userId: 'u1',
                voteItemId: 'fun',
                createdAt: minutesAgo(120),
                updatedAt: minutesAgo(120),
                ...vote,
            })

        beforeEach(async () => {
            project = {
                id: randomUUID(),
                name: 'Event',
                owner: 'owner',
                members: ['owner'],
                voteItems: [{ id: 'fun' }, { id: 'comment' }],
            }
            await addVote()
            await addVote({ userId: 'u2' })
            await addVote({ userId: 'u3', status: 'deleted' })
        })

        afterAll(() => deleteApp(app))

        it('computes and stores the summary of an event that has none', async () => {
            const { summary, computedAt } = await refresh()

            expect(summary).toMatchObject({
                voterCount: 2,
                voteCountByItem: { fun: 2, comment: 0 },
            })
            const stored = (await summaryRef().get()).data()
            expect(JSON.parse(stored?.summary)).toEqual(summary)
            expect(stored?.computedAt.toMillis()).toBe(computedAt)
            expect(stored?.voteCount).toBe(3)
            expect(stored).not.toHaveProperty('refreshStartedAt')
        })

        it('counts the same votes as the dashboard query did', async () => {
            await addVote({ userId: 'nullDate', createdAt: null })
            await userVotes().add({
                status: 'active',
                userId: 'noDate',
                voteItemId: 'fun',
            })

            const { summary } = await refresh()

            expect(summary.voterCount).toBe(3)
            expect(
                summary.votesByQuarterHour.map(([, votes]) => votes)
            ).toEqual([2])
        })

        it('keeps the figures for 15 minutes', async () => {
            const first = await refresh()
            await addVote({ userId: 'u4', updatedAt: Timestamp.now() })

            expect(await refresh()).toEqual(first)
        })

        it('counts again an old summary when a vote changed', async () => {
            await refresh()
            await makeStale()
            const { docs } = await userVotes().where('userId', '==', 'u2').get()
            await docs[0].ref.update({
                status: 'deleted',
                updatedAt: Timestamp.now(),
            })

            expect((await refresh()).summary.voterCount).toBe(1)
        })

        it('counts again an old summary when a vote document is gone', async () => {
            await refresh()
            await makeStale()
            const { docs } = await userVotes().where('userId', '==', 'u2').get()
            await docs[0].ref.delete()

            expect((await refresh()).summary.voterCount).toBe(1)
        })

        it('counts again an old summary when the form has a new item', async () => {
            await addVote({ voteItemId: 'new' })
            await refresh()
            await makeStale()
            project.voteItems?.push({ id: 'new' })

            expect((await refresh()).summary.voteCountByItem.new).toBe(1)
        })

        it('does not read the votes again when nothing changed', async () => {
            const first = await refresh()
            await makeStale()
            // Not a change the app can make: shows whether votes were read
            const { docs } = await userVotes().where('userId', '==', 'u2').get()
            await docs[0].ref.update({ status: 'deleted' })

            const second = await refresh()

            expect(second.summary).toEqual(first.summary)
            expect(second.computedAt).toBeGreaterThanOrEqual(first.computedAt)
        })

        it('counts once for concurrent calls', async () => {
            const results = await Promise.all(
                Array.from({ length: 5 }, refresh)
            )

            expect(
                new Set(results.map(({ computedAt }) => computedAt)).size
            ).toBe(1)
        })

        it('gives up waiting for a refresh that does not end', async () => {
            await summaryRef().set({ refreshStartedAt: Timestamp.now() })

            await expect(
                getFreshVoteSummary(db, project, { pollMs: 10, maxWaitMs: 50 })
            ).rejects.toMatchObject({ code: 'deadline-exceeded' })
        })

        it('takes over a refresh that was killed', async () => {
            await summaryRef().set({ refreshStartedAt: minutesAgo(5) })

            expect((await refresh()).summary.voterCount).toBe(2)
        })

        it('stores nothing when the votes are reset during the refresh', async () => {
            const resetDuringRefresh = new Proxy(project, {
                get: (target, key) => {
                    if (key === 'voteItems') {
                        return {
                            map: () => {
                                reset = summaryRef().delete()
                                return []
                            },
                        }
                    }
                    return Reflect.get(target, key)
                },
            })
            let reset: Promise<unknown> = Promise.resolve()

            await expect(
                getFreshVoteSummary(db, resetDuringRefresh, wait)
            ).rejects.toMatchObject({ code: 'aborted' })
            await reset
            expect((await summaryRef().get()).exists).toBe(false)
        })

        it('lets the next call retry after a failure', async () => {
            const failing = {
                ...project,
                voteItems: 'invalid' as unknown as Project['voteItems'],
            }
            await expect(
                getFreshVoteSummary(db, failing, wait)
            ).rejects.toThrow()

            expect((await refresh()).summary.voterCount).toBe(2)
        })
    }
)
