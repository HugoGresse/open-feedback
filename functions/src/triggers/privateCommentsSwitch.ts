import * as admin from 'firebase-admin'
import { onDocumentUpdated } from 'firebase-functions/v2/firestore'
import {
    PRIVATE_VOTES_COLLECTION,
    PUBLIC_VOTES_COLLECTION,
} from './models/talkComments'
import { writeTalkComments } from './writeTalkComments'

const CONCURRENT_TALKS = 20

/**
 * Moves the comments already posted when the organizers make them private, or
 * public again. Retried until it succeeds: moving them twice changes nothing.
 */
export const privateCommentsSwitched = onDocumentUpdated(
    { document: '/projects/{projectId}', retry: true, timeoutSeconds: 540 },
    async (event) => {
        const { before, after } = event.data ?? {}
        if (
            Boolean(before?.data()?.privateComments) ===
            Boolean(after?.data()?.privateComments)
        ) {
            return
        }
        await moveProjectComments(admin.firestore(), event.params.projectId)
    }
)

/** Puts the comments of every talk where the event setting asks for them. */
export const moveProjectComments = async (
    firestoreDb: FirebaseFirestore.Firestore,
    projectId: string
): Promise<void> => {
    const projectRef = firestoreDb.collection('projects').doc(projectId)
    const talkDocs = await Promise.all(
        [PUBLIC_VOTES_COLLECTION, PRIVATE_VOTES_COLLECTION].map((collection) =>
            projectRef.collection(collection).listDocuments()
        )
    )
    const talkIds = [...new Set(talkDocs.flat().map((talk) => talk.id))]

    const errors: string[] = []
    for (let i = 0; i < talkIds.length; i += CONCURRENT_TALKS) {
        const results = await Promise.allSettled(
            talkIds
                .slice(i, i + CONCURRENT_TALKS)
                .map((talkId) =>
                    writeTalkComments(firestoreDb, projectId, talkId)
                )
        )
        errors.push(
            ...results.flatMap((result, index) =>
                result.status === 'rejected'
                    ? [`${talkIds[i + index]}: ${result.reason}`]
                    : []
            )
        )
    }
    if (errors.length > 0) {
        // In the message: the runtime only logs the stack of a thrown error
        throw new Error(
            `Comments of ${errors.length}/${talkIds.length} talks not moved in event ${projectId}\n${errors.join('\n')}`
        )
    }
    console.log(
        `Comments of ${talkIds.length} talks moved in event ${projectId}`
    )
}
