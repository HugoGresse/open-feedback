import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'
import type { Project } from '../types/Project'

export const getProject = async (
    projectId: string | null
): Promise<Project> => {
    // doc() accepts a path: "X/userVotes/Y" would read another doc, and the
    // returned id would be "Y".
    if (
        typeof projectId !== 'string' ||
        !projectId ||
        projectId.includes('/')
    ) {
        throw new functions.https.HttpsError(
            'invalid-argument',
            'Missing required parameters.'
        )
    }

    const projectDoc = await admin
        .firestore()
        .collection('projects')
        .doc(projectId)
        .get()

    if (!projectDoc.exists) {
        throw new functions.https.HttpsError(
            'not-found',
            'Project has not been found.'
        )
    }

    const project = <Project>projectDoc.data()

    if (!project) {
        throw new functions.https.HttpsError(
            'not-found',
            'Project has not been found or is empty.'
        )
    }
    return {
        ...project,
        id: projectDoc.id,
    }
}
