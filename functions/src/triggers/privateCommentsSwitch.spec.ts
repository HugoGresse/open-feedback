import { deleteApp, initializeApp, type App } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { incrementVoteAggregate } from './aggregateVotes'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_TYPE_TEXT_PLUS,
    Vote,
    type VoteData,
} from './models/vote'
import { moveProjectComments } from './privateCommentsSwitch'

// Transactions are what is tested here, so it needs the Firestore emulator:
// run by `npm test` at the root, skipped by `npm test` in functions/.
describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
    'private comments',
    () => {
        let app: App
        let db: FirebaseFirestore.Firestore
        const date = Timestamp.fromMillis(1_700_000_000_000)

        beforeAll(() => {
            app = initializeApp(
                { projectId: 'demo-private-comments' },
                'private-comments-spec'
            )
            db = getFirestore(app)
        })
        afterAll(() => deleteApp(app))

        const project = () => db.collection('projects').doc('event')
        const setPrivate = (privateComments: boolean) =>
            project().set({ privateComments }, { merge: true })
        const read = async (collection: string, talkId = 'talk') =>
            (await project().collection(collection).doc(talkId).get()).data()
        const readPublic = (talkId?: string) => read('sessionVotes', talkId)
        const readPrivate = (talkId?: string) =>
            read('privateSessionVotes', talkId)

        const comment = (text: string, plus = 1, userId = 'alice') => ({
            text,
            plus,
            userId,
            createdAt: date,
            updatedAt: date,
        })
        const castVote = (id: string, data: Partial<VoteData>) =>
            incrementVoteAggregate(
                db,
                new Vote(id, {
                    projectId: 'event',
                    talkId: 'talk',
                    voteItemId: 'text',
                    userId: 'alice',
                    status: VOTE_STATUS_ACTIVE,
                    createdAt: date,
                    updatedAt: date,
                    ...data,
                })
            )
        const upVote = (voteId: string, data: Partial<VoteData> = {}) =>
            castVote(`up-${voteId}`, {
                voteType: VOTE_TYPE_TEXT_PLUS,
                voteId,
                ...data,
            })

        beforeEach(async () => {
            await db.recursiveDelete(db.collection('projects'))
        })

        describe('aggregation', () => {
            it('writes the comments with the counts when they are public', async () => {
                await setPrivate(false)
                await castVote('c1', { text: 'hello' })
                await castVote('b1', { voteItemId: 'bool' })

                expect(await readPublic()).toEqual({
                    text: { c1: comment('hello') },
                    bool: 1,
                })
                expect(await readPrivate()).toBeUndefined()
            })

            it('keeps the comments out of the public document when they are private', async () => {
                await setPrivate(true)
                await castVote('b1', { voteItemId: 'bool' })
                await castVote('c1', { text: 'hello' })
                await upVote('c1')
                await castVote('c1', { text: 'edited' })
                await castVote('c2', { text: 'bye' })
                await castVote('c2', {
                    text: 'bye',
                    status: VOTE_STATUS_DELETED,
                })

                expect(await readPublic()).toEqual({ bool: 1 })
                expect(await readPrivate()).toEqual({
                    text: { c1: comment('edited', 2), c2: {} },
                })
            })

            it('does not write the comments of a deleted event', async () => {
                await castVote('c1', { text: 'late' })

                expect(await readPublic()).toBeUndefined()
                expect(await readPrivate()).toBeUndefined()
            })
        })

        describe('switch', () => {
            const publicVotes = {
                bool: 3,
                text: {
                    c1: comment('hello', 4),
                    c2: comment('world', 2, 'bob'),
                    // Hidden by the moderation, or deleted by its author
                    hidden: {},
                },
                'other.text': { c3: comment('dotted id') },
            }
            const comments = {
                text: { c1: publicVotes.text.c1, c2: publicVotes.text.c2 },
                'other.text': publicVotes['other.text'],
            }

            beforeEach(async () => {
                await setPrivate(false)
                const talks = project().collection('sessionVotes')
                await talks.doc('talk').set(publicVotes)
                await talks.doc('countsOnly').set({ bool: 1 })
            })

            it('moves the comments both ways, even run twice', async () => {
                await setPrivate(true)
                await moveProjectComments(db, 'event')
                await moveProjectComments(db, 'event')

                expect(await readPublic()).toEqual({ bool: 3 })
                expect(await readPrivate()).toEqual(comments)
                expect(await readPublic('countsOnly')).toEqual({ bool: 1 })
                expect(await readPrivate('countsOnly')).toBeUndefined()

                await setPrivate(false)
                await moveProjectComments(db, 'event')
                await moveProjectComments(db, 'event')

                expect(await readPublic()).toEqual({ bool: 3, ...comments })
                expect(await readPrivate()).toBeUndefined()
            })

            it('moves the comments of more talks than one batch', async () => {
                const ids = Array.from({ length: 45 }, (_, i) => `talk-${i}`)
                await Promise.all(
                    ids.map((id) =>
                        project()
                            .collection('sessionVotes')
                            .doc(id)
                            .set(publicVotes)
                    )
                )
                await setPrivate(true)
                await moveProjectComments(db, 'event')

                for (const id of ids) {
                    expect(await readPublic(id)).toEqual({ bool: 3 })
                    expect(await readPrivate(id)).toEqual(comments)
                }
            }, 20_000)

            it('keeps the up-votes of a comment voted before it is moved', async () => {
                await setPrivate(true)
                await upVote('c1')
                await castVote('c2', { text: 'edited', userId: 'bob' })

                expect(await readPublic()).toEqual({ bool: 3 })
                expect(await readPrivate()).toEqual({
                    ...comments,
                    text: {
                        c1: comment('hello', 5),
                        c2: comment('edited', 2, 'bob'),
                    },
                })
            })

            it('keeps a comment hidden after the switch hidden when switched back', async () => {
                await setPrivate(true)
                await moveProjectComments(db, 'event')
                await castVote('c2', {
                    text: 'world',
                    status: 'hidden' as VoteData['status'],
                })
                await setPrivate(false)
                await moveProjectComments(db, 'event')

                expect((await readPublic())?.text).toEqual({
                    c1: comments.text.c1,
                })
            })

            it('loses no vote cast during the switches', async () => {
                const votes = Array.from({ length: 12 }, (_, i) => i)
                await Promise.all([
                    setPrivate(true).then(() =>
                        moveProjectComments(db, 'event')
                    ),
                    ...votes.map((i) =>
                        castVote(`new-${i}`, { text: `text ${i}` })
                    ),
                    ...votes.map(() => upVote('c1')),
                    ...votes.map((i) =>
                        castVote(`bool-${i}`, { voteItemId: 'bool' })
                    ),
                ])

                expect(await readPublic()).toEqual({ bool: 15 })
                const text = (await readPrivate())?.text
                expect(text.c1.plus).toBe(16)
                expect(Object.keys(text)).toHaveLength(14)
            }, 30_000)
        })
    }
)
