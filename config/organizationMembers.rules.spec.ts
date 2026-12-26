import fs from 'node:fs'
import path from 'node:path'
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
    addDoc,
    arrayRemove,
    arrayUnion,
    collection,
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

describe('Organization owner and roles rules', () => {
    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            // Its own: the other rules specs clear their database meanwhile
            projectId: 'demo-organization-members-rules',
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
        ) =>
            setDoc(doc(as('alice', token), 'organizations/new'), {
                name: 'Organization',
                ownerUserId: 'alice',
                adminUserIds: ['alice'],
                editorUserIds: ['alice'],
                viewerUserIds: ['alice'],
                ...fields,
            })

        test.each([
            ['a verified email', emailToken(true)],
            ['an email not verified yet', emailToken(false)],
            ['a phone number', phoneToken],
        ])(
            'an account with %s can create its organization',
            async (_, token) => {
                await assertSucceeds(create({}, token))
            }
        )

        test('an anonymous account cannot create an organization', async () => {
            await assertFails(create({}, anonymousToken))
        })

        test('refuses another owner', async () => {
            await assertFails(create({ ownerUserId: 'bob' }))
        })

        test.each(['adminUserIds', 'editorUserIds', 'viewerUserIds'])(
            'refuses %s with anyone but the creator alone',
            async (role) => {
                await assertFails(create({ [role]: ['alice', 'bob'] }))
                await assertFails(create({ [role]: ['bob'] }))
                await assertFails(create({ [role]: [] }))
                await assertFails(create({ [role]: 'alice' }))
            }
        )

        test('refuses missing roles', async () => {
            await assertFails(
                setDoc(doc(as('alice'), 'organizations/new'), {
                    name: 'Organization',
                    ownerUserId: 'alice',
                })
            )
        })
    })

    describe('update', () => {
        const update = (uid: string, fields: Record<string, unknown>) =>
            updateDoc(doc(as(uid), 'organizations/org'), fields)

        beforeEach(async () => {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'organizations/org'), {
                    name: 'Organization',
                    ownerUserId: 'owner',
                    adminUserIds: ['owner', 'admin'],
                    editorUserIds: ['owner', 'admin', 'editor'],
                    viewerUserIds: ['owner', 'admin', 'editor', 'viewer'],
                })
            })
        })

        test.each(['owner', 'admin'])(
            '%s can edit the organization and the role of its members',
            async (uid) => {
                await assertSucceeds(update(uid, { name: 'Renamed' }))
                await assertSucceeds(
                    update(uid, {
                        editorUserIds: arrayUnion('viewer'),
                        adminUserIds: arrayUnion('viewer'),
                    })
                )
                await assertSucceeds(
                    update(uid, { adminUserIds: arrayRemove('viewer') })
                )
                await assertSucceeds(
                    update(uid, {
                        editorUserIds: arrayRemove('viewer'),
                        viewerUserIds: arrayRemove('viewer'),
                    })
                )
            }
        )

        test.each(['owner', 'admin'])(
            '%s cannot add someone who is not a member',
            async (uid) => {
                for (const role of [
                    'adminUserIds',
                    'editorUserIds',
                    'viewerUserIds',
                ]) {
                    await assertFails(
                        update(uid, { [role]: arrayUnion('stranger') })
                    )
                    await assertFails(
                        update(uid, { [role]: ['owner', 'stranger'] })
                    )
                }
            }
        )

        test('the owner can give the organization to a member only', async () => {
            await assertFails(update('owner', { ownerUserId: 'stranger' }))
            await assertFails(update('owner', { ownerUserId: null }))
            await assertFails(update('owner', { ownerUserId: deleteField() }))
            await assertSucceeds(
                update('owner', {
                    ownerUserId: 'viewer',
                    adminUserIds: arrayUnion('viewer'),
                    editorUserIds: arrayUnion('viewer'),
                })
            )
        })

        test('an admin cannot change the owner', async () => {
            await assertFails(update('admin', { ownerUserId: 'admin' }))
        })

        test.each(['editor', 'viewer', 'stranger'])(
            '%s cannot edit the organization',
            async (uid) => {
                await assertFails(update(uid, { name: 'Renamed' }))
            }
        )

        test('an organization stored without some roles can still be edited', async () => {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'organizations/old'), {
                    ownerUserId: 'owner',
                    adminUserIds: ['owner'],
                })
            })
            await assertSucceeds(
                updateDoc(doc(as('owner'), 'organizations/old'), {
                    name: 'Renamed',
                    viewerUserIds: ['owner'],
                })
            )
        })
    })

    test('an invite names its author', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'organizations/org'), {
                ownerUserId: 'owner',
                adminUserIds: ['owner'],
            })
        })
        const invite = (fields: Record<string, unknown>) =>
            addDoc(collection(as('owner'), 'invites'), {
                organizationId: 'org',
                role: 'Viewer',
                destinationUserInfo: 'guest@example.com',
                ...fields,
            })

        await assertSucceeds(invite({ originUserId: 'owner' }))
        await assertFails(invite({}))
        await assertFails(invite({ originUserId: 'admin' }))
    })
})
