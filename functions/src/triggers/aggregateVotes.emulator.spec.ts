import * as admin from 'firebase-admin'
import { Timestamp } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { aggregateVotesCreate, aggregateVotesUpdate } from './aggregateVotes'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_TYPE_TEXT_PLUS,
    type VoteData,
} from './models/vote'

// Run by `npm test` at the root, skipped by `npm test` in functions/
describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
    'aggregateVotes triggers',
    () => {
        let app: admin.app.App
        let db: FirebaseFirestore.Firestore

        beforeAll(() => {
            // The default app: the triggers use it
            app = admin.initializeApp({ projectId: 'demo-aggregate-votes' })
            db = admin.firestore()
        })
        afterAll(() => app.delete())

        beforeEach(async () => {
            await db.recursiveDelete(db.collection('projects'))
            await db.doc('projects/event').set({ name: 'Event' })
            await db.doc('projects/other').set({ name: 'Other' })
        })

        const params = { projectId: 'event', voteId: 'v1' }
        const voteRef = (id: string) => db.doc(`projects/event/userVotes/${id}`)
        // A vote stored in one event that names another one
        const voteData = (data: Partial<VoteData>): VoteData => ({
            projectId: 'other',
            talkId: 'talk',
            voteItemId: 'fun',
            userId: 'voter',
            status: VOTE_STATUS_ACTIVE,
            createdAt: Timestamp.fromMillis(1_700_000_000_000),
            updatedAt: Timestamp.fromMillis(1_700_000_000_000),
            ...data,
        })
        const save = async (id: string, data: Partial<VoteData>) => {
            await voteRef(id).set(voteData(data))
            return voteRef(id).get()
        }

        const create = async (id: string, data: Partial<VoteData>) =>
            aggregateVotesCreate.run({
                params: { ...params, voteId: id },
                data: await save(id, data),
            } as never)
        const update = async (id: string, data: Partial<VoteData>) =>
            aggregateVotesUpdate.run({
                params: { ...params, voteId: id },
                data: {
                    before: await voteRef(id).get(),
                    after: await save(id, data),
                },
            } as never)

        const results = async (projectId: string) =>
            (
                await db.doc(`projects/${projectId}/sessionVotes/talk`).get()
            ).data()

        it('counts a vote in the event it is stored in', async () => {
            await create('v1', {})
            expect(await results('event')).toEqual({ fun: 1 })

            await update('v1', { status: VOTE_STATUS_DELETED })
            expect(await results('event')).toEqual({ fun: 0 })
            expect(await results('other')).toBeUndefined()
        })

        it('writes a comment and its up-votes in the event they are stored in', async () => {
            await create('c1', { voteItemId: 'comment', text: 'Hello' })
            await create('u1', {
                voteItemId: 'comment',
                voteType: VOTE_TYPE_TEXT_PLUS,
                voteId: 'c1',
            })
            await update('c1', { voteItemId: 'comment', text: 'Edited' })

            expect(await results('event')).toMatchObject({
                comment: { c1: { text: 'Edited', plus: 2 } },
            })
            expect(await results('other')).toBeUndefined()
        })
    }
)
