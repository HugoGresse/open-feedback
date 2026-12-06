import fs from 'node:fs'
import path from 'node:path'
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { doc, setDoc } from 'firebase/firestore'
import {
    deleteObject,
    listAll,
    ref,
    uploadBytes,
    type StorageReference,
} from 'firebase/storage'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

// The storage rules read the project and organization documents from the
// Firestore database of the project the emulators run for, set by
// `firebase emulators:exec` (`npm test`). No fallback: this spec clears that
// database, which must not be a developer's local data. Another project ID
// than the Firestore rules spec, which clears its database while this runs.
const projectId = process.env.GCLOUD_PROJECT
if (!projectId) {
    throw new Error('Run with `npm test`: GCLOUD_PROJECT is not set.')
}

const UID_OWNER = 'ownerUserId'
const UID_ORG_EDITOR = 'orgEditorUserId'
const UID_STRANGER = 'strangerUserId'

const image = new Uint8Array([137, 80, 78, 71])

let testEnv: RulesTestEnvironment

const storageOf = (uid: string | null) =>
    uid
        ? testEnv.authenticatedContext(uid).storage()
        : testEnv.unauthenticatedContext().storage()

// Seeded with the rules disabled, as the admin would have uploaded it.
const seedFile = (filePath: string) =>
    testEnv.withSecurityRulesDisabled(async (context) => {
        await uploadBytes(ref(context.storage(), filePath), image, {
            contentType: 'image/png',
        })
    })

// testEnv.clearStorage() only deletes the files at the root of the bucket.
const deleteAll = async (folder: StorageReference): Promise<void> => {
    const { items, prefixes } = await listAll(folder)
    await Promise.all([
        ...items.map((item) => deleteObject(item)),
        ...prefixes.map(deleteAll),
    ])
}

describe('Storage rules', () => {
    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            projectId,
            firestore: {
                rules: 'rules_version = "2"; service cloud.firestore { match /databases/{db}/documents { match /{doc=**} { allow read, write: if false; } } }',
            },
            storage: {
                rules: fs.readFileSync(
                    path.join(import.meta.dirname, 'storage.rules'),
                    'utf8'
                ),
            },
        })
    })

    afterAll(async () => {
        await testEnv.cleanup()
    })

    beforeEach(async () => {
        await testEnv.clearFirestore()
        await testEnv.withSecurityRulesDisabled((context) =>
            deleteAll(ref(context.storage()))
        )
        await testEnv.withSecurityRulesDisabled(async (context) => {
            const db = context.firestore()
            await setDoc(doc(db, 'organizations/org'), {
                editorUserIds: [UID_ORG_EDITOR],
                adminUserIds: [],
            })
            await setDoc(doc(db, 'projects/ev'), {
                owner: UID_OWNER,
                members: [UID_OWNER],
                organizationId: 'org',
            })
        })
    })

    describe('project images', () => {
        const filePath = 'projects/ev/abc_my logo +1 é.png'

        test.each([UID_OWNER, UID_ORG_EDITOR])(
            '%s can upload and delete an image',
            async (uid) => {
                const fileRef = ref(storageOf(uid), filePath)
                await assertSucceeds(
                    uploadBytes(fileRef, image, { contentType: 'image/png' })
                )
                await assertSucceeds(deleteObject(fileRef))
            }
        )

        test.each([UID_STRANGER, null])(
            '%s cannot delete an image',
            async (uid) => {
                await seedFile(filePath)
                await assertFails(deleteObject(ref(storageOf(uid), filePath)))
            }
        )

        test('an admin cannot upload a file that is not an image', async () => {
            await assertFails(
                uploadBytes(ref(storageOf(UID_OWNER), filePath), image, {
                    contentType: 'text/html',
                })
            )
        })
    })

    test('organization images cannot be deleted', async () => {
        const filePath = 'organizations/org/abc_logo.png'
        await seedFile(filePath)
        await assertFails(
            deleteObject(ref(storageOf(UID_ORG_EDITOR), filePath))
        )
    })
})
