import fs from 'node:fs'
import path from 'node:path'
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { arrayUnion, doc, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

type TokenOptions = NonNullable<
    Parameters<RulesTestEnvironment['authenticatedContext']>[1]
>

let testEnv: RulesTestEnvironment

const emailToken = (email_verified: boolean): TokenOptions => ({
    email_verified,
    firebase: { sign_in_provider: 'password' },
})
const phoneToken: TokenOptions = { firebase: { sign_in_provider: 'phone' } }
const anonymousToken: TokenOptions = {
    firebase: { sign_in_provider: 'anonymous' },
}

const as = (uid: string, token = emailToken(true)) =>
    testEnv.authenticatedContext(uid, token).firestore()

const newEvent = (fields: Record<string, unknown> = {}) => ({
    name: 'Event',
    setupType: 'openfeedback',
    owner: 'alice',
    members: ['alice'],
    ...fields,
})

describe('Event owner and members rules', () => {
    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            // Its own: the other rules specs clear their database meanwhile
            projectId: 'demo-event-members-rules',
            firestore: {
                rules: fs.readFileSync(
                    path.join(__dirname, 'firestore.rules'),
                    'utf8'
                ),
            },
        })
    })
    afterAll(() => testEnv.cleanup())
    beforeEach(() => testEnv.clearFirestore())

    describe('create', () => {
        const create = (
            fields: Record<string, unknown> = {},
            token?: TokenOptions
        ) => setDoc(doc(as('alice', token), 'projects/new'), newEvent(fields))

        test.each([
            ['a verified email', emailToken(true)],
            ['an email not verified yet', emailToken(false)],
            ['a phone number', phoneToken],
        ])('an account with %s can create its event', async (_, token) => {
            await assertSucceeds(create({}, token))
        })

        test('an anonymous account cannot create an event', async () => {
            await assertFails(create({}, anonymousToken))
        })

        test.each([
            ['another owner', { owner: 'bob' }],
            ['another owner and member', { owner: 'bob', members: ['bob'] }],
            ['another member', { members: ['bob'] }],
            ['one more member', { members: ['alice', 'bob'] }],
            ['no member', { members: [] }],
            ['members that are not a list', { members: 'alice' }],
        ])('refuses %s', async (_, fields) => {
            await assertFails(create(fields))
        })

        test('refuses a missing owner or members', async () => {
            const db = as('alice')
            await assertFails(
                setDoc(doc(db, 'projects/new'), { members: ['alice'] })
            )
            await assertFails(
                setDoc(doc(db, 'projects/new'), { owner: 'alice' })
            )
        })

        test('an organization editor can only create its own event', async () => {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'organizations/org'), {
                    ownerUserId: 'bob',
                    adminUserIds: ['bob'],
                    editorUserIds: ['bob', 'alice'],
                    viewerUserIds: ['bob', 'alice'],
                })
            })
            await assertFails(
                create({ organizationId: 'org', members: ['alice', 'bob'] })
            )
            await assertSucceeds(create({ organizationId: 'org' }))
        })
    })

    describe('update', () => {
        const update = (uid: string, fields: Record<string, unknown>) =>
            updateDoc(doc(as(uid), 'projects/event'), fields)

        beforeEach(async () => {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                const db = context.firestore()
                await setDoc(doc(db, 'organizations/org'), {
                    ownerUserId: 'orgEditor',
                    editorUserIds: ['orgEditor'],
                    viewerUserIds: ['orgEditor'],
                })
                await setDoc(
                    doc(db, 'projects/event'),
                    newEvent({
                        members: ['alice', 'member', 'other'],
                        organizationId: 'org',
                    })
                )
                await setDoc(doc(db, 'projects/legacy'), { owner: 'alice' })
                await setDoc(
                    doc(db, 'projects/ownerNotListed'),
                    newEvent({ members: ['member', 'other'] })
                )
            })
        })

        test.each(['alice', 'member', 'orgEditor'])(
            '%s can edit the event and remove a member',
            async (uid) => {
                await assertSucceeds(update(uid, { name: 'Renamed' }))
                await assertSucceeds(
                    update(uid, { members: ['alice', 'member'] })
                )
            }
        )

        test.each(['alice', 'member', 'orgEditor'])(
            '%s cannot add a member nor change the owner',
            async (uid) => {
                await assertFails(update(uid, { members: arrayUnion('bob') }))
                await assertFails(update(uid, { members: ['alice', 'bob'] }))
                await assertFails(update(uid, { owner: 'member' }))
            }
        )

        // getMemberIds adds the owner to the list the member screen writes
        test('removing a member can put the owner in the members', async () => {
            await assertSucceeds(
                updateDoc(doc(as('alice'), 'projects/ownerNotListed'), {
                    members: ['member', 'alice'],
                })
            )
        })

        test('an event without members can still be edited', async () => {
            await assertSucceeds(
                updateDoc(doc(as('alice'), 'projects/legacy'), { name: 'Old' })
            )
        })
    })
})
