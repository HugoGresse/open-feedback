import type { Auth } from 'firebase-admin/auth'
import { uniq, uniqBy } from 'lodash'
import { getOrganization } from '../helpers/getOrganization'
import type { Project } from '../types/Project'

/** The most users of one lookup. An event can list any number of members. */
export const MAX_RECIPIENTS = 100
const MAX_UID_LENGTH = 128

type UserLookup = Pick<Auth, 'getUsers'>

export interface ReportRecipient {
    uid: string
    email: string
}

const isValidUid = (uid: unknown): uid is string =>
    typeof uid === 'string' && uid.length > 0 && uid.length <= MAX_UID_LENGTH

// From Firebase Auth: the users collection is written by its owners, so its
// email field can claim any address. So can an account whose email is not
// verified.
const getVerifiedUsers = async (
    auth: UserLookup,
    uids: unknown[]
): Promise<ReportRecipient[]> => {
    // One invalid uid makes the whole lookup fail
    const validUids = uniq(uids.filter(isValidUid)).slice(0, MAX_RECIPIENTS)
    const { users } = await auth.getUsers(validUids.map((uid) => ({ uid })))
    return uniqBy(
        users
            .filter((user) => user.emailVerified && !user.disabled)
            .flatMap(({ uid, email }) => (email ? [{ uid, email }] : [])),
        'email'
    )
}

/**
 * The event owner and members. When none can be reached by email, the owner
 * and the admins of the organization of the event, if it has one.
 */
export const getReportRecipients = async (
    auth: UserLookup,
    project: Project
): Promise<ReportRecipient[]> => {
    const members = await getVerifiedUsers(auth, [
        project.owner,
        ...(project.members ?? []),
    ])
    if (members.length > 0 || !project.organizationId) {
        return members
    }
    const organization = await getOrganization(project.organizationId)
    return getVerifiedUsers(auth, [
        organization.ownerUserId,
        ...(organization.adminUserIds ?? []),
    ])
}
