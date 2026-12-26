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
    const deletions = Promise.allSettled(
        invites.docs.map((invite) => writer.delete(invite.ref))
    )
    // Never rejects: only each delete tells that it failed.
    await writer.close()
    const failure = (await deletions).find(
        (result) => result.status === 'rejected'
    )
    if (failure) {
        throw failure.reason
    }
}
