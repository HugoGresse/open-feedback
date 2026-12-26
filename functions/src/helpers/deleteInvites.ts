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
    // close() never rejects: only each delete tells that it failed.
    const deletions = invites.docs.map((invite) => writer.delete(invite.ref))
    await Promise.all([...deletions, writer.close()])
}
