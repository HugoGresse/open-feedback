import * as admin from 'firebase-admin'
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest'
import { InvitationType } from '../../types/InvitationType'
import { applyInvites, INVITER_ERROR } from './applyInvites'

// Run by `npm test` at the root, skipped by `npm test` in functions/
describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
    'applyInvites on Firestore',
    () => {
        let app: admin.app.App
        let db: FirebaseFirestore.Firestore

        beforeAll(() => {
            // The default app: applyInvites uses it
            app = admin.initializeApp({ projectId: 'demo-apply-invites' })
            db = admin.firestore()
        })
        afterAll(() => app.delete())

        beforeEach(async () => {
            vi.spyOn(console, 'log').mockImplementation(() => undefined)
            await db.recursiveDelete(db.collection('projects'))
            await db.recursiveDelete(db.collection('invites'))
            await db
                .doc('projects/event')
                .set({ owner: 'owner', members: ['owner'] })
        })

        const apply = () =>
            applyInvites(
                'invite',
                { type: InvitationType.ProjectInvitationType, id: 'event' },
                'guest'
            )
        const addInvite = (originUserId: string, status = 'emailSent') =>
            db.doc('invites/invite').set({ status, originUserId })
        const members = async () =>
            (await db.doc('projects/event').get()).data()?.members
        const invite = async () => (await db.doc('invites/invite').get()).data()

        it('adds the guest and completes the invite', async () => {
            await addInvite('owner')

            await apply()

            expect(await members()).toEqual(['owner', 'guest'])
            expect(await invite()).toMatchObject({ status: 'completed' })
        })

        it('adds nobody when the author is not in the event', async () => {
            await addInvite('formerMember')

            await apply()

            expect(await members()).toEqual(['owner'])
            expect(await invite()).toMatchObject({
                status: 'error',
                error: INVITER_ERROR,
            })
        })

        it('adds nobody from an invite cancelled or completed meanwhile', async () => {
            await apply()
            expect(await members()).toEqual(['owner'])

            await addInvite('owner', 'completed')
            await apply()
            expect(await members()).toEqual(['owner'])
        })

        it('completes several invites to the same event at once', async () => {
            const guests = ['g1', 'g2']
            await Promise.all(
                guests.map((guest) =>
                    db
                        .doc(`invites/${guest}`)
                        .set({ status: 'emailSent', originUserId: 'owner' })
                )
            )

            await Promise.all(
                guests.map((guest) =>
                    applyInvites(
                        guest,
                        {
                            type: InvitationType.ProjectInvitationType,
                            id: 'event',
                        },
                        guest
                    )
                )
            )

            expect((await members()).sort()).toEqual([...guests, 'owner'])
            // One waits for the other before it tries again
        }, 20_000)
    }
)
