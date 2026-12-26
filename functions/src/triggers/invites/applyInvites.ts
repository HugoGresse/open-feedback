import admin, { firestore } from 'firebase-admin'
import { arrayUnion, serverTimestamp } from '../../helpers/firebaseInit'
import { OrganizationRole } from '../../types/OrganizationRoles'
import FieldValue = firestore.FieldValue
import { InvitationType } from '../../types/InvitationType'
import type { InviteTarget } from './getInviteTarget'

export const INVITER_ERROR =
    'The author of the invite can no longer invite to its target'

/**
 * Adds the user to the target of the invite and completes the invite, or marks
 * it as errored when its author has no longer the right to invite to it. An
 * invite cancelled or completed meanwhile is left as it is.
 */
export const applyInvites = async (
    invitationId: string,
    target: InviteTarget,
    invitedUserId: string
) => {
    const targetUpdate = formatUpdate(target.type, invitedUserId, target.role)
    const db = admin.firestore()
    const targetRef = db.collection(target.type).doc(target.id)
    const inviteRef = db.collection('invites').doc(invitationId)

    try {
        await db.runTransaction(async (transaction) => {
            const invite = (await transaction.get(inviteRef)).data()
            if (invite?.status !== 'emailSent') {
                return
            }
            const targetDoc = await transaction.get(targetRef)
            const isAllowed = canInvite(
                target.type,
                targetDoc.data(),
                invite.originUserId
            )
            if (isAllowed) {
                transaction.update(targetRef, targetUpdate)
            }
            transaction.update(inviteRef, {
                updatedAt: serverTimestamp(),
                ...(isAllowed
                    ? { status: 'completed' }
                    : { status: 'error', error: INVITER_ERROR }),
            })
        })
    } catch (error) {
        console.log(error)
        await markInviteAsErrored(invitationId, JSON.stringify(error))
    }
}

/** Same people as the create rule of `invites` in config/firestore.rules. */
const canInvite = (
    invitationType: InvitationType,
    target: FirebaseFirestore.DocumentData | undefined,
    inviterId: unknown
): boolean => {
    if (!target || typeof inviterId !== 'string') {
        return false
    }
    return invitationType === InvitationType.ProjectInvitationType
        ? target.owner === inviterId || !!target.members?.includes(inviterId)
        : !!target.adminUserIds?.includes(inviterId)
}

export const markInviteAsErrored = (invitationId: string, error: string) =>
    admin.firestore().collection('invites').doc(invitationId).update({
        updatedAt: serverTimestamp(),
        status: 'error',
        error,
    })

const formatUpdate = (
    invitationType: InvitationType,
    invitedUserId: string,
    role?: string
) => {
    switch (invitationType) {
        case InvitationType.ProjectInvitationType:
            return formatProjectUpdate(invitedUserId)
        case InvitationType.OrganizationInvitationType:
            if (role) {
                return formatOrganizationUpdate(invitedUserId, role)
            }
            throw new Error('Missing role for invite')
        default:
            throw new Error('InvitationType unknown')
    }
}

const formatOrganizationUpdate = (
    invitedUserId: string,
    role: string
): { [key: string]: FieldValue | string | number } => {
    const organizationRole =
        OrganizationRole[role as keyof typeof OrganizationRole]
    switch (organizationRole) {
        case OrganizationRole.Viewer:
            return {
                viewerUserIds: arrayUnion(invitedUserId),
                updatedAt: serverTimestamp(),
            }
        case OrganizationRole.Editor:
            return {
                viewerUserIds: arrayUnion(invitedUserId),
                editorUserIds: arrayUnion(invitedUserId),
                updatedAt: serverTimestamp(),
            }
        case OrganizationRole.Admin:
            return {
                viewerUserIds: arrayUnion(invitedUserId),
                editorUserIds: arrayUnion(invitedUserId),
                adminUserIds: arrayUnion(invitedUserId),
                updatedAt: serverTimestamp(),
            }
        // No Owner: an invite must never transfer ownership
        default:
            throw new Error('Unknown role to process organization invite')
    }
}
const formatProjectUpdate = (invitedUserId: string) => ({
    members: arrayUnion(invitedUserId),
    updatedAt: serverTimestamp(),
})
