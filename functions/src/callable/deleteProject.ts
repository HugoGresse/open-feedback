import { onCall, HttpsError } from 'firebase-functions/v2/https'
// @ts-expect-error: no type declaration for firebase tools
import firebaseTools from 'firebase-tools'
import { assertUserAuthenticated } from '../helpers/assertUserAuthenticated'
import { deleteInvites } from '../helpers/deleteInvites'
import { getProject } from '../helpers/getProject'
import type { Project } from '../types/Project'
import { getOrganization } from '../helpers/getOrganization'
import {
    deleteStoragePrefixes,
    isLegacyFolderShared,
    projectStoragePrefixes,
} from '../helpers/storagePrefixes'

export const deleteProject = onCall(
    {
        timeoutSeconds: 540,
        memory: '2GiB',
    },
    async (request) => {
        const uid = assertUserAuthenticated(request)
        const projectId: unknown = request.data?.projectId
        if (
            typeof projectId !== 'string' ||
            !projectId ||
            // doc() accepts a path: "X/userVotes/Y" would check the
            // permission on that doc, then delete the event Y.
            projectId.includes('/')
        ) {
            throw new HttpsError('invalid-argument', 'Invalid projectId.')
        }
        const project = await getProject(projectId)

        console.log(
            `User ${uid} has requested to delete projectId ${projectId} (${project.name})`
        )

        await assertProjectDeletionGranted(project, uid)

        console.log(
            `User ${uid} has requested to delete projectId ${projectId} (${project.name}) and was granted`
        )

        // Storage first: if it fails, the event is still there and the
        // deletion can be retried (once the Firestore doc is gone, nothing
        // points to the files anymore).
        await deleteProjectStorage(project.id)
        await deleteProjectFirestore(project.id)
        // Last: no invite can be added once the event is gone.
        await deleteProjectInvites(project.id)
        return 'Delete successful'
    }
)

// Its organization's images (organizations/{id}/) are shared by all its
// events: they are only deleted with the organization.
const deleteProjectStorage = async (projectId: string) => {
    const legacyFolderShared = await isLegacyFolderShared(
        'organizations',
        projectId
    )
    await deleteStoragePrefixes(
        projectStoragePrefixes(projectId, legacyFolderShared)
    )
    console.log(`Storage deleted for project ${projectId}`)
}

const deleteProjectFirestore = async (projectId: string) => {
    return firebaseTools.firestore
        .delete(`/projects/${projectId}`, {
            project: process.env.GCLOUD_PROJECT,
            recursive: true,
            force: true,
            yes: true,
        })
        .then(() => {
            console.log(`Firestore deleted for project ${projectId}`)
        })
}

// The event is already gone, so the deletion cannot be retried: a failed
// cleanup is logged, the deletion still succeeded.
const deleteProjectInvites = async (projectId: string) => {
    try {
        await deleteInvites('projectId', projectId)
    } catch (error) {
        console.error(`Invites not deleted for project ${projectId}`, error)
    }
}

const assertProjectDeletionGranted = async (project: Project, uid: string) => {
    if (project.organizationId) {
        const organization = await getOrganization(project.organizationId)
        if (
            organization.ownerUserId === uid ||
            organization.editorUserIds.includes(uid) ||
            organization.adminUserIds.includes(uid)
        ) {
            return
        }
    }

    if (project.owner === uid) {
        return
    }

    let message = 'Only the project owner can delete a project.'
    if (project.organizationId) {
        message =
            'Only the event owner or an organization editor/admin/owner can delete this event.'
    }

    throw new HttpsError('permission-denied', message)
}
