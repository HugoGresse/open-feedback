import { type CallableRequest, HttpsError } from 'firebase-functions/v2/https'
import * as admin from 'firebase-admin'
import type { Project } from '../types/Project'
import { assertUserAuthenticated } from './assertUserAuthenticated'
import { getOrganization } from './getOrganization'
import { getProject } from './getProject'

/** Same people as the read rule of `userVotes` in config/firestore.rules. */
export const checkReadProjectVotesAllowed = async (
    request: CallableRequest
): Promise<Project> => {
    const uid = assertUserAuthenticated(request)
    const project = await getProject(request.data?.projectId)

    if (
        project.owner === uid ||
        project.members?.includes(uid) ||
        (await isSuperAdmin(uid)) ||
        (await isOrganizationViewer(uid, project.organizationId))
    ) {
        return project
    }

    throw new HttpsError(
        'permission-denied',
        'Only the event members or its organization members can see the votes.'
    )
}

const isSuperAdmin = async (uid: string): Promise<boolean> => {
    const superAdmin = await admin
        .firestore()
        .doc(`admins/users/admins/${uid}`)
        .get()
    return superAdmin.exists
}

// Editors, admins and the owner of an organization are also in viewerUserIds.
const isOrganizationViewer = async (
    uid: string,
    organizationId: string | undefined
): Promise<boolean> => {
    if (!organizationId) {
        return false
    }
    const organization = await getOrganization(organizationId)
    return !!organization.viewerUserIds?.includes(uid)
}
