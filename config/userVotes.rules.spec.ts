import fs from 'node:fs'
import path from 'node:path'
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
    deleteField,
    doc,
    serverTimestamp,
    setDoc,
    Timestamp,
    updateDoc,
} from 'firebase/firestore'
import { COMMENT_MAX_LENGTH } from '../src/core/contants'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

type VoteFields = Record<string, unknown>

const EVENT = 'event'
const VOTE_ID = 'vote'

let testEnv: RulesTestEnvironment

const asVoter = (uid = 'voter') =>
    testEnv
        .authenticatedContext(uid, {
            firebase: { sign_in_provider: 'anonymous' },
        })
        .firestore()
const asOrganizer = (uid: string) =>
    testEnv
        .authenticatedContext(uid, {
            email_verified: true,
            firebase: { sign_in_provider: 'password' },
        })
        .firestore()

// The fields voteFor (src/feedback/vote/voteActions.ts) writes
const booleanVote = (fields: VoteFields = {}): VoteFields => ({
    projectId: EVENT,
    talkId: 'talk',
    voteItemId: 'fun',
    id: VOTE_ID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    userId: 'voter',
    status: 'active',
    ...fields,
})
const comment = (fields: VoteFields = {}) =>
    booleanVote({ voteItemId: 'comment', text: 'Great talk', ...fields })
// The fields upVoteOnTextVoteItemVote writes
const upVote = (fields: VoteFields = {}) =>
    booleanVote({
        voteItemId: 'comment',
        voteId: 'someComment',
        voteType: 'textPlus',
        ...fields,
    })

const votePath = (id = VOTE_ID) => `projects/${EVENT}/userVotes/${id}`

const longestText = 'é'.repeat(COMMENT_MAX_LENGTH)
const tooLongText = `${longestText}!`

const seedVote = (vote: VoteFields) =>
    testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), votePath()), vote)
    })

describe('User votes rules', () => {
    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            // Its own: the other rules specs clear their database meanwhile
            projectId: 'demo-user-votes-rules',
            firestore: {
                rules: fs.readFileSync(
                    path.join(__dirname, 'firestore.rules'),
                    'utf8'
                ),
            },
        })
    })
    afterAll(() => testEnv.cleanup())

    beforeEach(async () => {
        await testEnv.clearFirestore()
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), `projects/${EVENT}`), {
                owner: 'owner',
                members: ['owner', 'member'],
                voteEndTime: '2020-01-01T00:00:00.000Z',
                organizationId: 'org',
            })
            await setDoc(doc(context.firestore(), 'organizations/org'), {
                ownerUserId: 'orgOwner',
                adminUserIds: ['orgOwner', 'orgAdmin'],
                editorUserIds: ['orgOwner', 'orgAdmin', 'orgEditor'],
                viewerUserIds: [
                    'orgOwner',
                    'orgAdmin',
                    'orgEditor',
                    'orgViewer',
                ],
            })
        })
    })

    describe('create', () => {
        const create = (vote: VoteFields) =>
            setDoc(doc(asVoter(), votePath()), vote, { merge: true })

        // The vote window of the event is over: they arrive late
        test.each([
            ['a vote', booleanVote()],
            ['a comment', comment()],
            ['the longest comment', comment({ text: longestText })],
            ['an up-vote', upVote()],
            [
                'a vote again after the votes were reset',
                booleanVote({ createdAt: Timestamp.fromMillis(1_500_000_000) }),
            ],
            [
                'a hidden comment again after the votes were reset',
                comment({ status: 'hidden' }),
            ],
            ['a vote read before its date', booleanVote({ createdAt: null })],
        ])('accepts %s', async (_, vote) => {
            await assertSucceeds(create(vote))
        })

        test.each<[string, VoteFields]>([
            ['of another event', { projectId: 'other' }],
            ['of another voter', { userId: 'someoneElse' }],
            ['with another id', { id: 'other' }],
            ['with an unknown status', { status: 'winner' }],
            ['with an empty talk', { talkId: '' }],
            ['with a talk that is not a string', { talkId: ['talk'] }],
            ['with a vote item that is not a string', { voteItemId: 1 }],
            ['with a text that is not a string', { text: { a: 1 } }],
            ['with a text that is too long', { text: tooLongText }],
            ['with a date that is not one', { createdAt: 'yesterday' }],
            ['with an update date that is not one', { updatedAt: 12 }],
            ['with an unknown field', { plus: 1000 }],
            ['with a moderation field', { hiddenAt: serverTimestamp() }],
            ['with an unknown type', { voteType: 'text', voteId: 'c1' }],
            ['up-voting nothing', { voteType: 'textPlus' }],
            ['up-voting an invalid id', { voteType: 'textPlus', voteId: 1 }],
            ['naming a comment without up-voting it', { voteId: 'c1' }],
        ])('refuses a vote %s', async (_, fields) => {
            await assertFails(create(booleanVote(fields)))
        })

        test.each(['projectId', 'userId', 'talkId', 'voteItemId', 'status'])(
            'refuses a vote without %s',
            async (field) => {
                const { [field]: _, ...vote } = booleanVote()
                await assertFails(create(vote))
            }
        )

        test('refuses a vote of someone not signed in', async () => {
            await assertFails(
                setDoc(
                    doc(
                        testEnv.unauthenticatedContext().firestore(),
                        votePath()
                    ),
                    booleanVote()
                )
            )
        })
    })

    describe('update by the voter', () => {
        const save = (fields: VoteFields) =>
            setDoc(doc(asVoter(), votePath()), fields, { merge: true })
        const remove = () =>
            save({ status: 'deleted', updatedAt: serverTimestamp() })

        test.each([
            ['a vote', booleanVote],
            ['a comment', comment],
            ['an up-vote', upVote],
        ])('accepts %s removed then cast again', async (_, vote) => {
            await seedVote(vote())
            await assertSucceeds(remove())
            await assertSucceeds(save(vote()))
        })

        test('accepts the edit of a comment', async () => {
            await seedVote(comment())
            await assertSucceeds(save(comment({ text: 'Edited' })))
            await assertSucceeds(
                updateDoc(doc(asVoter(), votePath()), {
                    text: 'Edited again',
                    updatedAt: serverTimestamp(),
                })
            )
        })

        test('accepts the edit and the deletion of a moderated comment', async () => {
            await seedVote(
                comment({
                    status: 'hidden',
                    hiddenAt: serverTimestamp(),
                    unhiddenAt: serverTimestamp(),
                })
            )
            await assertSucceeds(
                save(comment({ status: 'hidden', text: 'Edited' }))
            )
            await assertSucceeds(remove())
        })

        test('accepts a comment from before the limit removed or shortened', async () => {
            await seedVote(comment({ text: `${tooLongText}!!` }))
            await assertSucceeds(remove())
            await assertFails(save({ text: `${tooLongText}!!!` }))
            await assertSucceeds(save({ text: tooLongText }))
            await assertSucceeds(save(comment({ text: longestText })))
        })

        test.each<[string, VoteFields]>([
            ['the event', { projectId: 'other' }],
            ['the voter', { userId: 'someoneElse' }],
            ['the id', { id: 'other' }],
            ['the status to an unknown one', { status: 'winner' }],
            ['the text to something else', { text: 1 }],
            ['the text to one that is too long', { text: tooLongText }],
            ['the talk to something else', { talkId: 1 }],
            ['a moderation field', { hiddenAt: serverTimestamp() }],
            ['an unknown field', { plus: 1000 }],
            ['the event by removing it', { projectId: deleteField() }],
            ['the voter by removing it', { userId: deleteField() }],
        ])('refuses to change %s', async (_, fields) => {
            await seedVote(comment())
            await assertFails(save(fields))
        })

        test('refuses to change the vote of someone else', async () => {
            await seedVote(comment())
            const db = asVoter('someoneElse')
            await assertFails(
                updateDoc(doc(db, votePath()), { status: 'deleted' })
            )
            await assertFails(
                updateDoc(doc(db, votePath()), { userId: 'someoneElse' })
            )
        })
    })

    describe.each(['owner', 'member', 'orgOwner', 'orgAdmin', 'orgEditor'])(
        'update by an organizer: %s',
        (uid) => {
            const update = (fields: VoteFields) =>
                updateDoc(doc(asOrganizer(uid), votePath()), fields)

            // The second one was stored before the fields were checked
            test.each([
                ['a comment', comment()],
                [
                    'a malformed comment',
                    comment({ projectId: 'other', plus: 9 }),
                ],
            ])('can hide and show %s', async (_, vote) => {
                await seedVote(vote)
                await assertSucceeds(
                    update({
                        status: 'hidden',
                        updatedAt: serverTimestamp(),
                        hiddenAt: serverTimestamp(),
                    })
                )
                await assertSucceeds(
                    update({
                        status: 'active',
                        updatedAt: serverTimestamp(),
                        unhiddenAt: serverTimestamp(),
                    })
                )
            })

            test.each<[string, VoteFields]>([
                ['voter', { userId: uid }],
                ['event', { projectId: 'other' }],
                ['text', { text: 'Rewritten' }],
                ['talk', { talkId: 'other' }],
            ])('cannot change its %s', async (_, fields) => {
                await seedVote(comment())
                await assertFails(update(fields))
            })

            test.each<[string, VoteFields]>([
                ['hide', { status: 'hidden', hiddenAt: serverTimestamp() }],
                ['show', { status: 'active', unhiddenAt: serverTimestamp() }],
            ])('cannot %s a comment its author deleted', async (_, fields) => {
                await seedVote(
                    comment({ status: 'deleted', hiddenAt: serverTimestamp() })
                )
                await assertFails(
                    update({ ...fields, updatedAt: serverTimestamp() })
                )
            })

            test('can touch a comment its author deleted, only to keep it so', async () => {
                await seedVote(comment({ status: 'deleted' }))
                await assertSucceeds(update({ updatedAt: serverTimestamp() }))
                await assertFails(update({ status: deleteField() }))
                await assertFails(update({ text: 'Rewritten' }))
            })

            test.each<[string, VoteFields]>([
                ['a rating', booleanVote()],
                ['an up-vote', upVote()],
            ])('cannot hide %s', async (_, vote) => {
                await seedVote(vote)
                await assertFails(
                    update({ status: 'hidden', hiddenAt: serverTimestamp() })
                )
            })

            test.each<[string, VoteFields]>([
                ['delete it', { status: 'deleted' }],
                ['give it an unknown status', { status: 'winner' }],
                [
                    'hide it from a later date',
                    {
                        status: 'hidden',
                        hiddenAt: Timestamp.fromMillis(4_000_000_000_000),
                    },
                ],
                ['date it with a text', { status: 'hidden', updatedAt: 'x' }],
            ])('cannot %s', async (_, fields) => {
                await seedVote(comment())
                await assertFails(update(fields))
            })

            test('can hide a comment stored without a status', async () => {
                const { status: _, ...vote } = comment()
                await seedVote(vote)
                await assertSucceeds(
                    update({ status: 'hidden', hiddenAt: serverTimestamp() })
                )
            })

            test('can still remove then cast again their own vote', async () => {
                await seedVote(booleanVote({ userId: uid }))
                await assertSucceeds(update({ status: 'deleted' }))
                await assertSucceeds(update({ status: 'active' }))
            })
        }
    )

    describe('moderation refused', () => {
        const hide = (uid: string) =>
            updateDoc(doc(asOrganizer(uid), votePath()), {
                status: 'hidden',
                updatedAt: serverTimestamp(),
                hiddenAt: serverTimestamp(),
            })

        beforeEach(() => seedVote(comment()))

        test.each(['orgViewer', 'stranger'])('to %s', async (uid) => {
            await assertFails(hide(uid))
        })

        test('to the editors of another organization', async () => {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'organizations/other'), {
                    editorUserIds: ['otherEditor'],
                })
            })
            await assertFails(hide('otherEditor'))
        })

        test('to anyone but its members on an event without organization', async () => {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await updateDoc(doc(context.firestore(), `projects/${EVENT}`), {
                    organizationId: deleteField(),
                })
            })
            await assertFails(hide('orgEditor'))
            await assertSucceeds(hide('member'))
        })

        test.each<[string, VoteFields]>([
            ['hide', { status: 'hidden', hiddenAt: serverTimestamp() }],
            ['show', { status: 'active', unhiddenAt: serverTimestamp() }],
        ])('cannot %s a comment its author deleted', async (_, fields) => {
            await seedVote(
                comment({ status: 'deleted', hiddenAt: serverTimestamp() })
            )
            await assertFails(
                update({ ...fields, updatedAt: serverTimestamp() })
            )
        })

        test('can touch a comment its author deleted, only to keep it so', async () => {
            await seedVote(comment({ status: 'deleted' }))
            await assertSucceeds(update({ updatedAt: serverTimestamp() }))
            await assertFails(update({ status: deleteField() }))
            await assertFails(update({ text: 'Rewritten' }))
        })

        test('can hide a comment stored without a status', async () => {
            const { status: _, ...vote } = comment()
            await seedVote(vote)
            await assertSucceeds(
                update({ status: 'hidden', hiddenAt: serverTimestamp() })
            )
        })

        test('can still remove then cast again their own vote', async () => {
            await seedVote(booleanVote({ userId: 'member' }))
            await assertSucceeds(update({ status: 'deleted' }))
            await assertSucceeds(update({ status: 'active' }))
        })
    })
})
