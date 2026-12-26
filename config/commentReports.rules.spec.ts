import fs from 'node:fs'
import path from 'node:path'
import {
    assertFails,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, describe, test } from 'vitest'

// Written by the reportComment function only: the event owner must not learn
// who reported, nor a voter reset the limits.
const PATHS = [
    'projects/p1/commentReports/v1',
    'projects/p1/commentReports/v1/reporters/voter',
    'projects/p1/commentReportLimits/event',
    'commentReportMemberLimits/owner',
    'commentReportReporterLimits/voter',
]

let testEnv: RulesTestEnvironment

beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
        // The other rules specs clear their own project while this runs
        projectId: 'demo-comment-reports-rules',
        firestore: {
            rules: fs.readFileSync(
                path.resolve(__dirname, 'firestore.rules'),
                'utf8'
            ),
        },
    })
    await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore()
        await setDoc(doc(firestore, 'projects/p1'), {
            owner: 'owner',
            members: ['owner'],
        })
        for (const reportPath of PATHS) {
            await setDoc(doc(firestore, reportPath), { reportedAt: 1 })
        }
    })
})

afterAll(() => testEnv.cleanup())

describe.each(['owner', 'voter'])('comment reports as %s', (uid) => {
    test.each(PATHS)('cannot read nor write %s', async (reportPath) => {
        const firestore = testEnv
            .authenticatedContext(uid, { email_verified: true })
            .firestore()
        const reference = doc(firestore, reportPath)

        await assertFails(getDoc(reference))
        await assertFails(getDocs(collection(firestore, reference.parent.path)))
        await assertFails(setDoc(reference, { reportedAt: 2 }))
    })
})
