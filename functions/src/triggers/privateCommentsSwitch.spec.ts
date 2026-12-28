import { deleteApp, initializeApp, type App } from 'firebase-admin/app'
import {
    DocumentReference,
    getFirestore,
    Timestamp,
} from 'firebase-admin/firestore'
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest'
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

        const voteItems = [
            { id: 'bool', type: 'boolean' },
            { id: 'text', type: 'text' },
            { id: 'other.text', type: 'text' },
        ]
        const project = () => db.collection('projects').doc('event')
        const setPrivate = (privateComments: boolean) =>
            project().set({ voteItems, privateComments }, { merge: true })
        const removeSetting = () => project().set({ voteItems })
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
        const voteData = (data: Partial<VoteData>): VoteData => ({
            projectId: 'event',
            talkId: 'talk',
            voteItemId: 'text',
            userId: 'alice',
            status: VOTE_STATUS_ACTIVE,
            createdAt: date,
            updatedAt: date,
            ...data,
        })
        const saveVote = (id: string, data: Partial<VoteData>) =>
            project().collection('userVotes').doc(id).set(voteData(data))
        const aggregate = (id: string, data: Partial<VoteData>) =>
            incrementVoteAggregate(db, 'event', new Vote(id, voteData(data)))
        const castVote = async (id: string, data: Partial<VoteData>) => {
            await saveVote(id, data)
            await aggregate(id, data)
        }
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
            describe.each([
                { name: 'never set', setPublic: removeSetting },
                { name: 'off', setPublic: () => setPrivate(false) },
            ])('with the setting $name', ({ setPublic }) => {
                beforeEach(async () => {
                    await setPublic()
                })

                it('writes the comments with the counts', async () => {
                    await castVote('c1', { text: 'hello' })
                    await castVote('b1', { voteItemId: 'bool' })
                    await castVote('b2', { voteItemId: 'bool' })
                    await aggregate('b2', {
                        voteItemId: 'bool',
                        status: VOTE_STATUS_DELETED,
                    })
                    await upVote('c1')
                    await castVote('c1', { text: 'edited' })
                    await castVote('c2', { text: 'bye' })
                    await castVote('c2', {
                        text: 'bye',
                        status: VOTE_STATUS_DELETED,
                    })

                    expect(await readPublic()).toEqual({
                        text: { c1: comment('edited', 2), c2: {} },
                        bool: 1,
                    })
                    expect(await readPrivate()).toBeUndefined()
                })

                it('follows the current comment when the events come late', async () => {
                    await castVote('c1', { text: 'edited' })
                    await aggregate('c1', { text: 'first version' })
                    expect((await readPublic())?.text).toEqual({
                        c1: comment('edited'),
                    })

                    await castVote('c1', {
                        text: 'edited',
                        status: VOTE_STATUS_DELETED,
                    })
                    await aggregate('c1', { text: 'edited' })
                    expect((await readPublic())?.text).toEqual({ c1: {} })
                })

                it('ignores an up-vote of a comment being deleted', async () => {
                    await castVote('c1', { text: 'hello' })
                    await saveVote('c1', {
                        text: 'hello',
                        status: VOTE_STATUS_DELETED,
                    })
                    await upVote('c1')

                    expect((await readPublic())?.text).toEqual({
                        c1: comment('hello'),
                    })
                })

                it('writes nothing for the votes of a reset event', async () => {
                    await aggregate('c1', { text: 'late' })
                    await aggregate('up-c1', {
                        voteType: VOTE_TYPE_TEXT_PLUS,
                        voteId: 'c1',
                    })

                    expect(await readPublic()).toBeUndefined()
                })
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

            it('saves the read of the private votes when the setting was never set', async () => {
                const get = vi.spyOn(DocumentReference.prototype, 'get')
                const readCollections = async (id: string) => {
                    get.mockClear()
                    await castVote(id, { text: 'hello' })
                    return get.mock.contexts.map(
                        (ref) => (ref as DocumentReference).parent.id
                    )
                }

                await removeSetting()
                expect(await readCollections('c1')).toEqual([
                    'sessionVotes',
                    'privateSessionVotes',
                    'sessionVotes',
                ])
                expect(await readCollections('c2')).toEqual(['sessionVotes'])
                await setPrivate(false)
                expect(await readCollections('c3')).toEqual([
                    'privateSessionVotes',
                    'sessionVotes',
                ])
                get.mockRestore()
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
                await saveVote('c1', { text: 'hello' })
                await saveVote('c2', { text: 'world', userId: 'bob' })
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

            it('leaves the counts of a scale public', async () => {
                const scale = { 1: 2, 5: 4, na: 0 }
                const talk = project().collection('sessionVotes').doc('talk')
                await talk.set({ scale }, { merge: true })
                await setPrivate(true)
                await moveProjectComments(db, 'event')

                expect(await readPublic()).toEqual({ bool: 3, scale })
                expect(await readPrivate()).toEqual(comments)
            })

            it.each([
                { name: 'no vote', vote: undefined, c1: comments.text.c1 },
                {
                    name: 'the comment deleted',
                    vote: () =>
                        castVote('c1', {
                            text: 'hello',
                            status: VOTE_STATUS_DELETED,
                        }),
                    c1: {},
                },
                {
                    name: 'the comment edited',
                    vote: () => castVote('c1', { text: 'edited' }),
                    c1: comment('edited', 4),
                },
                {
                    name: 'an up-vote',
                    vote: () => upVote('c1'),
                    c1: comment('hello', 5),
                },
            ])(
                'brings back the comments when the setting is removed by hand, with $name before the move',
                async ({ vote, c1 }) => {
                    await setPrivate(true)
                    await moveProjectComments(db, 'event')
                    await removeSetting()
                    await vote?.()
                    await moveProjectComments(db, 'event')

                    expect(await readPublic()).toEqual({
                        bool: 3,
                        ...comments,
                        text: { ...comments.text, c1 },
                    })
                    expect(await readPrivate()).toBeUndefined()
                }
            )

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

            it('names a talk it could not move, and moves the others', async () => {
                await setPrivate(true)
                vi.spyOn(db, 'runTransaction').mockRejectedValueOnce(
                    new Error('10 ABORTED')
                )

                await expect(moveProjectComments(db, 'event')).rejects.toThrow(
                    'countsOnly: Error: 10 ABORTED'
                )
                expect(await readPrivate()).toEqual(comments)
            })

            it('brings back the comments of a talk without public votes', async () => {
                await setPrivate(true)
                await castVote('new', { talkId: 'comments', text: 'hello' })
                await setPrivate(false)
                await moveProjectComments(db, 'event')

                expect(await readPublic('comments')).toEqual({
                    text: { new: comment('hello') },
                })
                expect(await readPrivate('comments')).toBeUndefined()
            })

            it.each([
                { name: 'private', isPrivate: true },
                { name: 'public', isPrivate: false },
            ])(
                'applies the votes cast before their talk is made $name',
                async ({ isPrivate }) => {
                    await setPrivate(!isPrivate)
                    await moveProjectComments(db, 'event')
                    await setPrivate(isPrivate)
                    await upVote('c1')
                    await castVote('c2', { text: 'edited', userId: 'bob' })
                    await castVote('c3', {
                        voteItemId: 'other.text',
                        text: 'dotted id',
                        status: VOTE_STATUS_DELETED,
                    })

                    const votedComments = {
                        text: {
                            c1: comment('hello', 5),
                            c2: comment('edited', 2, 'bob'),
                        },
                        'other.text': { c3: {} },
                    }
                    expect(await readPublic()).toEqual(
                        isPrivate ? { bool: 3 } : { bool: 3, ...votedComments }
                    )
                    expect(await readPrivate()).toEqual(
                        isPrivate ? votedComments : undefined
                    )
                }
            )

            it('leaves no comment public when made private while it is written', async () => {
                await saveVote('new', { text: 'just posted' })
                const runTransaction = db.runTransaction.bind(db)
                let switched: Promise<void> | undefined
                vi.spyOn(db, 'runTransaction').mockImplementationOnce(
                    (updateFunction, options) =>
                        runTransaction(async (transaction) => {
                            const result = await updateFunction(transaction)
                            // Waits for this transaction, which read the event
                            switched ??= setPrivate(true).then(() =>
                                moveProjectComments(db, 'event')
                            )
                            await Promise.race([
                                switched,
                                new Promise((resolve) =>
                                    setTimeout(resolve, 500)
                                ),
                            ])
                            return result
                        }, options)
                )
                await aggregate('new', { text: 'just posted' })
                await switched

                expect(await readPublic()).toEqual({ bool: 3 })
                expect((await readPrivate())?.text.new).toEqual(
                    comment('just posted')
                )
            }, 30_000)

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

            it.each([
                { name: 'private', isPrivate: true },
                { name: 'public', isPrivate: false },
            ])(
                'loses no vote cast while the comments are made $name',
                async ({ isPrivate }) => {
                    await setPrivate(!isPrivate)
                    await moveProjectComments(db, 'event')
                    const votes = Array.from({ length: 12 }, (_, i) => i)
                    await Promise.all([
                        setPrivate(isPrivate).then(() =>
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

                    const [withComments, withoutComments] = isPrivate
                        ? [await readPrivate(), await readPublic()]
                        : [await readPublic(), await readPrivate()]
                    expect((await readPublic())?.bool).toBe(15)
                    expect(withoutComments?.text).toBeUndefined()
                    expect(withComments?.text.c1.plus).toBe(16)
                    const comments = Object.values(withComments?.text ?? {})
                    expect(
                        comments.filter((c) => (c as VoteData).text)
                    ).toHaveLength(14)
                },
                30_000
            )
        })
    }
)
