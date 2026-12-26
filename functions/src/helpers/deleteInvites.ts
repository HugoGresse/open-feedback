import * as admin from 'firebase-admin'

/** Deletes all the invites of an event or organization, whatever their status. */
export const deleteInvites = async (
    targetField: 'projectId' | 'organizationId',
    targetId: string
) => {
    const db = admin.firestore()
    const invites = await db
        .collection('invites')
        .where(targetField, '==', targetId)
        .get()
    const writer = db.bulkWriter()
    invites.forEach((invite) => {
        void writer.delete(invite.ref)
    })
    await writer.close()
}
