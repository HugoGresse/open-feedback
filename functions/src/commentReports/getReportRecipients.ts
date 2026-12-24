import type { Auth } from 'firebase-admin/auth'
import { chunk, uniq } from 'lodash'
import { getOrganization } from '../helpers/getOrganization'
import type { Project } from '../types/Project'

const MAX_USERS_PER_LOOKUP = 100
const MAX_UID_LENGTH = 128

type UserLookup = Pick<Auth, 'getUsers'>

const isValidUid = (uid: unknown): uid is string =>
    typeof uid === 'string' && uid.length > 0 && uid.length <= MAX_UID_LENGTH

// From Firebase Auth: the users collection is written by its owners, so its
// email field can claim any address. So can an account whose email is not
// verified.
const getVerifiedEmails = async (
    auth: UserLookup,
    uids: unknown[]
): Promise<string[]> => {
    // One invalid uid makes the whole lookup fail
    const validUids = uniq(uids.filter(isValidUid))
    const results = await Promise.all(
        chunk(validUids, MAX_USERS_PER_LOOKUP).map((batch) =>
            auth.getUsers(batch.map((uid) => ({ uid })))
        )
    )
    return uniq(
        results
            .flatMap((result) => result.users)
            .filter((user) => user.emailVerified && !user.disabled)
            .flatMap((user) => user.email ?? [])
    )
}

/**
 * The event owner and members. When none can be reached by email, the owner
 * and the admins of the organization of the event, if it has one.
 */
export const getReportRecipients = async (
    auth: UserLookup,
    project: Project
): Promise<string[]> => {
    const members = await getVerifiedEmails(auth, [
        project.owner,
        ...(project.members ?? []),
    ])
    if (members.length > 0 || !project.organizationId) {
        return members
    }
    const organization = await getOrganization(project.organizationId)
    return getVerifiedEmails(auth, [
        organization.ownerUserId,
        ...(organization.adminUserIds ?? []),
    ])
}
