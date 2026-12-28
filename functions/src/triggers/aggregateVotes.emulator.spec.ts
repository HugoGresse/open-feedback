import * as admin from 'firebase-admin'
import { setTimeout } from 'node:timers/promises'
import { DocumentReference, Timestamp } from 'firebase-admin/firestore'
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest'
import { aggregateVotesCreate, aggregateVotesUpdate } from './aggregateVotes'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_STATUS_HIDDEN,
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
            await db.doc('projects/event').set({
                name: 'Event',
                voteItems: [
                    { id: 'fun', type: 'boolean' },
                    { id: 'comment', type: 'text' },
                    { id: 'part', type: 'title' },
                    { id: 'untyped' },
                    { id: 'pace', type: 'scale' },
                ],
            })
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
            // Only the triggers write it, the clients leave it as it is
            const { plusCountedAt } = (await voteRef(id).get()).data() ?? {}
            await voteRef(id).set({
                ...voteData(data),
                ...(plusCountedAt && { plusCountedAt }),
            })
            return voteRef(id).get()
        }

        // Writes the vote, and returns the handling of its event
        const saveNew = async (id: string, data: Partial<VoteData>) => {
            const event = {
                params: { ...params, voteId: id },
                data: await save(id, data),
            }
            return () => aggregateVotesCreate.run(event as never)
        }
        const saveChange = async (id: string, data: Partial<VoteData>) => {
            const event = {
                params: { ...params, voteId: id },
                data: {
                    before: await voteRef(id).get(),
                    after: await save(id, data),
                },
            }
            return () => aggregateVotesUpdate.run(event as never)
        }
        const create = async (id: string, data: Partial<VoteData>) =>
            (await saveNew(id, data))()
        const update = async (id: string, data: Partial<VoteData>) =>
            (await saveChange(id, data))()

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

        const comment = { voteItemId: 'comment', text: 'Hello' }
        const upVote = {
            voteItemId: 'comment',
            voteType: VOTE_TYPE_TEXT_PLUS,
            voteId: 'c1',
        } as const
        const seedResults = (votes: Record<string, unknown>) =>
            db.doc('projects/event/sessionVotes/talk').set(votes)

        describe('a vote only changes the results by what it counts for', () => {
            const VOTE: Partial<VoteData> = {}
            const DELETED: Partial<VoteData> = { status: VOTE_STATUS_DELETED }
            const HIDDEN: Partial<VoteData> = { status: VOTE_STATUS_HIDDEN }

            it.each([
                ['deleted', [DELETED], undefined],
                ['deleted, then cast', [DELETED, VOTE], 1],
                ['hidden, then deleted', [HIDDEN, DELETED], undefined],
                ['cast, hidden, cast again', [VOTE, HIDDEN, VOTE], 1],
                ['cast, hidden, deleted', [VOTE, HIDDEN, DELETED], 0],
                ['cast, deleted, hidden', [VOTE, DELETED, HIDDEN], 0],
                ['cast twice', [VOTE, VOTE], 1],
            ])('%s', async (_, [first, ...next], count) => {
                await create('v1', first)
                for (const state of next) {
                    await update('v1', state)
                }
                expect((await results('event'))?.fun).toBe(count)
            })

            it('up-votes included', async () => {
                await create('c1', comment)
                await create('u1', { ...upVote, status: VOTE_STATUS_DELETED })
                await create('u2', upVote)
                await update('u2', { ...upVote, status: VOTE_STATUS_HIDDEN })
                await update('u2', upVote)

                expect((await results('event'))?.comment.c1.plus).toBe(2)
            })
        })

        describe('a scale', () => {
            const vote = (value?: VoteData['value']): Partial<VoteData> => ({
                voteItemId: 'pace',
                ...(value !== undefined && { value }),
            })
            const removed = { status: VOTE_STATUS_DELETED } as const

            it('counts the votes by step', async () => {
                await create('v1', vote(2))
                await create('v2', vote(2))
                await create('v3', vote('na'))
                await update('v2', vote(4))
                expect(await results('event')).toEqual({
                    pace: { 2: 1, 4: 1, na: 1 },
                })

                await update('v1', { ...vote(2), ...removed })
                await update('v1', vote(5))
                await update('v3', { ...vote('na'), ...removed })
                expect(await results('event')).toEqual({
                    pace: { 2: 0, 4: 1, 5: 1, na: 0 },
                })
            })

            it('moves a vote to another step in one write', async () => {
                await create('v1', vote(2))
                const states: unknown[] = []
                const unsubscribe = db
                    .doc('projects/event/sessionVotes/talk')
                    .onSnapshot((snapshot) => states.push(snapshot.data()))
                await vi.waitFor(() => expect(states).toHaveLength(1))

                await update('v1', vote(4))
                await vi.waitFor(() =>
                    expect(states.at(-1)).toEqual({ pace: { 2: 0, 4: 1 } })
                )
                unsubscribe()
                expect(states).toHaveLength(2)
            })

            it('ignores the vote of an old page until it has a step', async () => {
                await create('v1', vote())
                expect(await results('event')).toBeUndefined()

                await update('v1', vote(3))
                expect(await results('event')).toEqual({ pace: { 3: 1 } })
            })

            it('still removes the vote of a deleted item', async () => {
                await seedResults({ gone: { 3: 1 } })
                const goneVote = { voteItemId: 'gone', value: 3 }
                await voteRef('v1').set(voteData(goneVote))
                await update('v1', { ...goneVote, ...removed })
                expect(await results('event')).toEqual({ gone: { 3: 0 } })
            })
        })

        it('counts the votes on an item without a type', async () => {
            await create('v1', { voteItemId: 'untyped' })
            expect(await results('event')).toEqual({ untyped: 1 })
        })

        it.each([
            [VOTE_STATUS_DELETED, VOTE_STATUS_HIDDEN],
            [VOTE_STATUS_HIDDEN, VOTE_STATUS_DELETED],
            // What the moderation page saves for a comment already deleted
            [VOTE_STATUS_DELETED, VOTE_STATUS_DELETED],
        ] as const)(
            'removes a comment left in the results, from %s to %s',
            async (before, after) => {
                await seedResults({ comment: { c1: { text: 'Hello' } } })
                await save('c1', { ...comment, status: before })
                await update('c1', { ...comment, status: after })
                expect(await results('event')).toEqual({ comment: { c1: {} } })
            }
        )

        describe('a vote of the wrong kind changes nothing', () => {
            it('on a text item', async () => {
                await create('c1', comment)
                await create('v1', { voteItemId: 'comment' })
                await update('v1', {
                    voteItemId: 'comment',
                    status: VOTE_STATUS_DELETED,
                })

                expect(await results('event')).toMatchObject({
                    comment: { c1: { text: 'Hello', plus: 1 } },
                })
            })

            it('on a boolean item', async () => {
                await create('v1', {})
                await create('v2', { text: 'Hello' })
                await create('u1', {
                    voteType: VOTE_TYPE_TEXT_PLUS,
                    voteId: 'v2',
                })
                await update('v2', {
                    text: 'Hello',
                    status: VOTE_STATUS_DELETED,
                })

                expect(await results('event')).toEqual({ fun: 1 })
            })

            it.each([{}, { text: 'Hello' }])(
                'on an item that takes no votes: %j',
                async (vote) => {
                    await create('v1', { voteItemId: 'part', ...vote })
                    expect(await results('event')).toBeUndefined()
                }
            )

            it('and a vote that changes kind leaves the results', async () => {
                await create('v1', {})
                await update('v1', { text: 'Hello' })
                expect(await results('event')).toEqual({ fun: 0 })
                await update('v1', {})
                expect(await results('event')).toEqual({ fun: 1 })

                await create('c1', comment)
                await update('c1', { voteItemId: 'comment', text: '' })
                expect(await results('event')).toEqual({
                    fun: 1,
                    comment: { c1: {} },
                })
            })
        })

        describe('a vote item deleted since', () => {
            it('ignores the first votes', async () => {
                await create('v1', { voteItemId: 'gone' })
                await create('c1', { voteItemId: 'gone', text: 'Hello' })
                expect(await results('event')).toBeUndefined()
            })

            it('keeps its count right', async () => {
                await seedResults({ gone: 4 })
                await create('v1', { voteItemId: 'gone' })
                await create('v2', { voteItemId: 'gone' })
                await update('v1', {
                    voteItemId: 'gone',
                    status: VOTE_STATUS_DELETED,
                })
                expect(await results('event')).toEqual({ gone: 5 })
            })

            it('lets the moderation hide and show a comment', async () => {
                const gone = { voteItemId: 'gone', text: 'Hello' }
                await seedResults({ gone: { c1: { text: 'Hello', plus: 1 } } })
                await save('c1', gone)

                await update('c1', { ...gone, status: VOTE_STATUS_HIDDEN })
                expect(await results('event')).toEqual({ gone: { c1: {} } })
                await update('c1', gone)
                expect(await results('event')).toMatchObject({
                    gone: { c1: { text: 'Hello' } },
                })
            })

            it('shows a comment hidden before the comments were made private', async () => {
                const hidden: Partial<VoteData> = {
                    voteItemId: 'gone',
                    text: 'Hello',
                    status: VOTE_STATUS_HIDDEN,
                    hiddenAt: Timestamp.fromMillis(1_700_000_060_000),
                }
                await db.doc('projects/event').update({ privateComments: true })
                await save('c1', hidden)
                await update('c1', {
                    ...hidden,
                    status: VOTE_STATUS_ACTIVE,
                    unhiddenAt: Timestamp.fromMillis(1_700_000_120_000),
                })

                const talk = db.doc('projects/event/privateSessionVotes/talk')
                expect((await talk.get()).data()).toMatchObject({
                    gone: { c1: { text: 'Hello', plus: 1 } },
                })
            })
        })

        describe('a comment hidden by the moderation', () => {
            const at = (minutes: number) =>
                Timestamp.fromMillis(1_700_000_000_000 + minutes * 60_000)
            const hidden: Partial<VoteData> = {
                ...comment,
                status: VOTE_STATUS_HIDDEN,
                hiddenAt: at(1),
            }
            const status = async () =>
                (await voteRef('c1').get()).data()?.status

            beforeEach(async () => {
                await create('c1', comment)
                await update('c1', hidden)
            })

            it('stays hidden when its author edits it as active', async () => {
                await update('c1', {
                    ...hidden,
                    text: 'Edited',
                    status: VOTE_STATUS_ACTIVE,
                })

                expect(await results('event')).toEqual({ comment: { c1: {} } })
                expect((await voteRef('c1').get()).data()).toMatchObject({
                    text: 'Edited',
                    status: VOTE_STATUS_HIDDEN,
                })
            })

            it.each([at(2), null])(
                'comes back when the organizers show it (dated %j)',
                async (unhiddenAt) => {
                    await update('c1', {
                        ...hidden,
                        status: VOTE_STATUS_ACTIVE,
                        unhiddenAt,
                    })

                    expect(await results('event')).toMatchObject({
                        comment: { c1: { text: 'Hello', plus: 1 } },
                    })
                    expect(await status()).toBe(VOTE_STATUS_ACTIVE)
                }
            )

            describe('and shown again', () => {
                const shown: Partial<VoteData> = {
                    ...hidden,
                    status: VOTE_STATUS_ACTIVE,
                    unhiddenAt: at(2),
                }
                const withdrawn: Partial<VoteData> = {
                    ...upVote,
                    status: VOTE_STATUS_DELETED,
                }
                const plus = async () =>
                    (await results('event'))?.comment.c1.plus

                beforeEach(async () => {
                    await update('c1', shown)
                    await create('u1', upVote)
                    await create('u2', upVote)
                    await update('c1', { ...hidden, hiddenAt: at(3) })
                })
                const shownAgain: Partial<VoteData> = {
                    ...shown,
                    hiddenAt: at(3),
                    unhiddenAt: at(4),
                }
                const showAgain = () => update('c1', shownAgain)

                it('keeps its up-votes', async () => {
                    await showAgain()
                    expect(await plus()).toBe(3)
                })

                it('counts the next up-votes and withdrawals', async () => {
                    await showAgain()
                    await update('u1', withdrawn)
                    expect(await plus()).toBe(2)
                    await update('u2', withdrawn)
                    expect(await plus()).toBe(1)
                    await create('u3', upVote)
                    expect(await plus()).toBe(2)
                })

                it('has the up-votes changed while it was hidden', async () => {
                    await update('u1', withdrawn)
                    await create('u3', upVote)
                    await create('u4', upVote)
                    await showAgain()
                    expect(await plus()).toBe(4)
                })

                it('does not count twice an up-vote handled late', async () => {
                    const handleUpVote = await saveNew('u3', upVote)
                    const handleWithdrawal = await saveChange('u1', withdrawn)
                    await showAgain()
                    await handleUpVote()
                    await handleWithdrawal()
                    expect(await plus()).toBe(3)
                })

                it('counts an up-vote ignored before the comment left the results', async () => {
                    await seedResults({
                        comment: { c1: { text: 'Hello', plus: 3 } },
                    })
                    await create('u3', upVote)
                    expect(await plus()).toBe(3)
                    await showAgain()
                    expect(await plus()).toBe(4)
                })

                it('only counts its own active up-votes', async () => {
                    await save('u3', withdrawn)
                    await save('u4', { ...upVote, voteId: 'c2' })
                    await save('u5', { ...upVote, talkId: 'other' })
                    await save('u6', { ...upVote, voteItemId: 'fun' })
                    await save('u7', { voteItemId: 'comment', voteId: 'c1' })
                    await showAgain()
                    expect(await plus()).toBe(3)
                })

                it('keeps its up-votes once edited', async () => {
                    await showAgain()
                    await update('c1', { ...shownAgain, text: 'Edited' })
                    expect(await results('event')).toMatchObject({
                        comment: { c1: { text: 'Edited', plus: 3 } },
                    })
                })

                it('is not counted again by the date of its count', async () => {
                    const countedAt = async () =>
                        (await voteRef('c1').get()).data()?.plusCountedAt
                    await showAgain()
                    const date = await countedAt()
                    await showAgain()
                    expect(await plus()).toBe(3)
                    expect(await countedAt()).toEqual(date)
                })

                it('is counted each time it is shown', async () => {
                    await showAgain()
                    await update('c1', { ...hidden, hiddenAt: at(5) })
                    await create('u3', upVote)
                    await update('c1', {
                        ...shown,
                        hiddenAt: at(5),
                        unhiddenAt: at(6),
                    })
                    expect(await plus()).toBe(4)
                })

                it('starts over when its author deleted it, then wrote another one', async () => {
                    await showAgain()
                    await update('c1', {
                        ...shownAgain,
                        status: VOTE_STATUS_DELETED,
                    })
                    await update('c1', { ...shownAgain, text: 'Another' })
                    expect(await results('event')).toMatchObject({
                        comment: { c1: { text: 'Another', plus: 1 } },
                    })
                })

                it('keeps its up-votes when its author had deleted it', async () => {
                    await update('c1', {
                        ...hidden,
                        hiddenAt: at(3),
                        status: VOTE_STATUS_DELETED,
                    })
                    await showAgain()
                    expect(await plus()).toBe(3)
                })

                it('does not publish the date of the count', async () => {
                    await showAgain()
                    expect(
                        Object.keys((await results('event'))?.comment.c1).sort()
                    ).toEqual([
                        'createdAt',
                        'plus',
                        'text',
                        'updatedAt',
                        'userId',
                    ])
                    expect(
                        (await voteRef('c1').get()).data()?.plusCountedAt
                    ).toBeInstanceOf(Timestamp)
                })

                describe('while another change of it is being handled', {
                    // The emulator takes seconds to try a blocked write again
                    timeout: 20_000,
                }, () => {
                    // That change has read the results, but not written yet
                    const showDuring = async (handle: () => unknown) => {
                        const handleShow = await saveChange('c1', shownAgain)
                        const { get } = DocumentReference.prototype
                        let release = () => {}
                        const released = new Promise<void>((resolve) => {
                            release = resolve
                        })
                        let handled: unknown
                        await new Promise<void>((hasRead) => {
                            vi.spyOn(
                                DocumentReference.prototype,
                                'get'
                            ).mockImplementationOnce(async function (
                                this: DocumentReference
                            ) {
                                const snapshot = await get.call(this)
                                hasRead()
                                await released
                                return snapshot
                            })
                            handled = handle()
                        })
                        const show = handleShow()
                        await Promise.race([show, setTimeout(300)])
                        release()
                        await Promise.all([handled, show])
                    }
                    afterEach(() => vi.restoreAllMocks())

                    it('keeps its up-votes when its author saves it', async () => {
                        await seedResults({
                            comment: { c1: {}, c2: { text: 'Other', plus: 1 } },
                        })
                        await save('c1', shownAgain)
                        const handleEdit = await saveChange('c1', shownAgain)
                        await save('c1', { ...hidden, hiddenAt: at(3) })
                        await showDuring(handleEdit)
                        expect(await plus()).toBe(3)
                    })

                    it('counts once an up-vote, the comment still in the results', async () => {
                        await seedResults({
                            comment: { c1: { text: 'Hello', plus: 3 } },
                        })
                        const handleUpVote = await saveNew('u3', upVote)
                        await showDuring(handleUpVote)
                        expect(await plus()).toBe(4)
                    })
                })

                it('keeps its up-votes when made private meanwhile', async () => {
                    await db
                        .doc('projects/event')
                        .update({ privateComments: true })
                    await showAgain()
                    const talk = await db
                        .doc('projects/event/privateSessionVotes/talk')
                        .get()
                    expect(talk.data()?.comment.c1.plus).toBe(3)
                })
            })

            it('stays shown when its author edits it as hidden', async () => {
                const shown: Partial<VoteData> = {
                    ...hidden,
                    status: VOTE_STATUS_ACTIVE,
                    unhiddenAt: at(2),
                }
                await update('c1', shown)
                await update('c1', {
                    ...shown,
                    text: 'Edited',
                    status: VOTE_STATUS_HIDDEN,
                })

                expect(await results('event')).toMatchObject({
                    comment: { c1: { text: 'Edited', plus: 1 } },
                })
                expect(await status()).toBe(VOTE_STATUS_ACTIVE)
            })

            it('can be hidden a second time', async () => {
                const hiddenTwice: Partial<VoteData> = {
                    ...hidden,
                    unhiddenAt: at(2),
                    hiddenAt: at(3),
                }
                await update('c1', {
                    ...hiddenTwice,
                    hiddenAt: at(1),
                    status: VOTE_STATUS_ACTIVE,
                })
                await update('c1', hiddenTwice)
                await update('c1', {
                    ...hiddenTwice,
                    status: VOTE_STATUS_ACTIVE,
                })

                expect(await results('event')).toEqual({ comment: { c1: {} } })
                expect(await status()).toBe(VOTE_STATUS_HIDDEN)
            })

            it('takes up-votes when it was shown before this rule', async () => {
                await seedResults({
                    comment: { c1: { text: 'Hello', plus: 1 } },
                })
                await save('c1', { ...hidden, status: VOTE_STATUS_ACTIVE })
                await create('u1', upVote)
                expect((await results('event'))?.comment.c1.plus).toBe(2)
            })

            it('can be removed when it was shown before this rule', async () => {
                const shownAgain: Partial<VoteData> = {
                    ...hidden,
                    status: VOTE_STATUS_ACTIVE,
                }
                await seedResults({ comment: { c1: { text: 'Hello' } } })
                await save('c1', shownAgain)

                await update('c1', {
                    ...shownAgain,
                    status: VOTE_STATUS_DELETED,
                })
                expect(await results('event')).toEqual({ comment: { c1: {} } })
            })

            it('can be deleted by its author', async () => {
                await update('c1', { ...hidden, status: VOTE_STATUS_DELETED })
                expect(await status()).toBe(VOTE_STATUS_DELETED)
            })

            it('is not hidden again once the organizers showed it', async () => {
                const before = await voteRef('c1').get()
                const after = await save('c1', {
                    ...hidden,
                    status: VOTE_STATUS_ACTIVE,
                })
                await save('c1', {
                    ...hidden,
                    status: VOTE_STATUS_ACTIVE,
                    unhiddenAt: at(2),
                })
                await aggregateVotesUpdate.run({
                    params: { ...params, voteId: 'c1' },
                    data: { before, after },
                } as never)

                expect(await status()).toBe(VOTE_STATUS_ACTIVE)
            })
        })
    }
)
