import fs from 'node:fs'
import path from 'node:path'
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
    arrayRemove,
    arrayUnion,
    deleteDoc,
    deleteField,
    doc,
    setDoc,
    updateDoc,
} from 'firebase/firestore'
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
        const update = (
            uid: string,
            fields: Record<string, unknown>,
            token?: TokenOptions
        ) => updateDoc(doc(as(uid, token), 'projects/event'), fields)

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
            })
        })

        test.each(['alice', 'member', 'orgEditor'])(
            '%s can edit the event and remove a member',
            async (uid) => {
                await assertSucceeds(update(uid, { name: 'Renamed' }))
                await assertSucceeds(
                    update(uid, { members: ['alice', 'member'] })
                )
                await assertSucceeds(
                    update(uid, { members: arrayRemove('member') })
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

        test('the event stays in its organization, or without one', async () => {
            await assertFails(update('alice', { organizationId: 'other' }))
            await assertFails(
                update('alice', { organizationId: deleteField() })
            )
            await assertFails(
                updateDoc(doc(as('alice'), 'projects/legacy'), {
                    organizationId: 'org',
                })
            )
        })

        test('only an account with a verified email or a phone can edit', async () => {
            const fields = { name: 'Renamed' }
            await assertSucceeds(update('alice', fields, phoneToken))
            await assertFails(update('alice', fields, emailToken(false)))
            await assertFails(update('stranger', fields))
        })

        test('an event without members can still be edited', async () => {
            await assertSucceeds(
                updateDoc(doc(as('alice'), 'projects/legacy'), { name: 'Old' })
            )
        })
    })

    describe('delete', () => {
        const remove = (uid: string, token?: TokenOptions, id = 'event') =>
            deleteDoc(doc(as(uid, token), `projects/${id}`))

        beforeEach(async () => {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                const db = context.firestore()
                await setDoc(doc(db, 'organizations/org'), {
                    ownerUserId: 'orgOwner',
                    adminUserIds: ['orgOwner', 'orgAdmin'],
                    editorUserIds: ['orgOwner', 'orgAdmin', 'orgEditor'],
                    viewerUserIds: ['orgOwner', 'orgAdmin', 'orgEditor'],
                })
                const members = ['alice', 'member']
                await setDoc(
                    doc(db, 'projects/event'),
                    newEvent({ members, organizationId: 'org' })
                )
                await setDoc(
                    doc(db, 'projects/personal'),
                    newEvent({ members })
                )
            })
        })

        test.each(['alice', 'orgOwner', 'orgAdmin'])(
            '%s can delete the event',
            async (uid) => {
                await assertSucceeds(remove(uid))
            }
        )

        test.each(['member', 'orgEditor', 'stranger'])(
            '%s cannot delete the event',
            async (uid) => {
                await assertFails(remove(uid))
            }
        )

        test('only its owner can delete an event without organization', async () => {
            await assertFails(remove('member', undefined, 'personal'))
            await assertFails(remove('orgAdmin', undefined, 'personal'))
            await assertSucceeds(remove('alice', undefined, 'personal'))
        })

        test('the owner needs a verified email or a phone', async () => {
            await assertFails(remove('alice', emailToken(false)))
            await assertSucceeds(remove('alice', phoneToken))
        })
    })
})
