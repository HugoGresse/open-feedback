import fs from 'node:fs'
import path from 'node:path'
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    setDoc,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

// The comments of an event with private comments are written by the functions
// in privateSessionVotes. Its own project ID: the other rules spec clears its
// database while this one runs.
const COMMENTS = 'projects/event/privateSessionVotes'

let testEnv: RulesTestEnvironment

const verified = {
    email_verified: true,
    firebase: { sign_in_provider: 'password' as const },
}
const as = (uid: string) =>
    testEnv.authenticatedContext(uid, verified).firestore()

describe('Private comments rules', () => {
    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            projectId: 'demo-private-comments-rules',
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
            const db = context.firestore()
            await setDoc(doc(db, 'organizations/org'), {
                ownerUserId: 'orgAdmin',
                adminUserIds: ['orgAdmin'],
                editorUserIds: ['orgAdmin'],
                viewerUserIds: ['orgAdmin', 'orgViewer'],
            })
            await setDoc(doc(db, 'projects/event'), {
                owner: 'owner',
                members: ['owner', 'member'],
                organizationId: 'org',
                privateComments: true,
            })
            await setDoc(doc(db, 'admins/users/admins/superAdmin'), {})
            await setDoc(doc(db, `${COMMENTS}/talk`), {
                text: { c1: { text: 'secret', userId: 'voter', plus: 1 } },
            })
        })
    })

    test('nobody outside of the organizers can read the comments', async () => {
        const outsiders = [
            testEnv.unauthenticatedContext().firestore(),
            as('stranger'),
            // Even the author of a comment
            testEnv
                .authenticatedContext('voter', {
                    firebase: { sign_in_provider: 'anonymous' },
                })
                .firestore(),
        ]
        for (const db of outsiders) {
            await assertFails(getDoc(doc(db, `${COMMENTS}/talk`)))
            await assertFails(getDocs(collection(db, COMMENTS)))
        }
    })

    test.each(['owner', 'member', 'orgViewer', 'orgAdmin', 'superAdmin'])(
        '%s can read the comments',
        async (uid) => {
            await assertSucceeds(getDoc(doc(as(uid), `${COMMENTS}/talk`)))
            await assertSucceeds(getDocs(collection(as(uid), COMMENTS)))
        }
    )

    test('only the functions write the comments', async () => {
        for (const uid of ['stranger', 'owner', 'orgAdmin']) {
            await assertFails(setDoc(doc(as(uid), `${COMMENTS}/talk`), {}))
            await assertFails(setDoc(doc(as(uid), `${COMMENTS}/new`), {}))
        }
    })

    test('the event and organization admins can reset them', async () => {
        await assertFails(deleteDoc(doc(as('stranger'), `${COMMENTS}/talk`)))
        await assertFails(deleteDoc(doc(as('orgViewer'), `${COMMENTS}/talk`)))
        await assertSucceeds(deleteDoc(doc(as('member'), `${COMMENTS}/talk`)))
        await assertSucceeds(deleteDoc(doc(as('orgAdmin'), `${COMMENTS}/talk`)))
    })
})
