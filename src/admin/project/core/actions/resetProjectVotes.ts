import type { TFunction } from 'i18next'
import type { AppThunk } from '../../../../store'
import { fireStoreMainInstance } from '../../../../firebase.ts'
import {
    collection,
    deleteDoc,
    doc,
    getDocs,
    writeBatch,
} from 'firebase/firestore'
import {
    fetchPrivateComments,
    PRIVATE_VOTES,
    PUBLIC_VOTES,
} from '../../votes/talkVotes'

export type ResetVotesProgressUpdate = (
    totalDocs: number,
    deletingDocsCount?: number
) => void

/**
 * Private first: making the comments public creates the public document of a
 * talk and deletes its private one, so a talk is always in one of the lists.
 */
const getTalkVotesCollections = async (projectId: string): Promise<string[]> =>
    (await fetchPrivateComments(projectId)) === undefined
        ? [PUBLIC_VOTES]
        : [PRIVATE_VOTES, PUBLIC_VOTES]

/** In one batch: the comments may be moving from one to the other. */
const deleteTalkVotes = (
    projectId: string,
    talkId: string,
    collections: string[]
): Promise<void> => {
    const batch = writeBatch(fireStoreMainInstance)
    for (const name of collections) {
        batch.delete(
            doc(fireStoreMainInstance, `projects/${projectId}/${name}`, talkId)
        )
    }
    return batch.commit()
}

export const resetProjectVotes =
    (
        projectId: string,
        // Unused, kept for the callers' signature.
        _t: TFunction,
        progressUpdates: ResetVotesProgressUpdate = () => {}
    ): AppThunk<Promise<boolean>> =>
    async () => {
        const voteSummary = doc(
            fireStoreMainInstance,
            `projects/${projectId}/private/voteSummary`
        )
        await deleteDoc(voteSummary)

        const userVotes = await getDocs(
            collection(fireStoreMainInstance, `projects/${projectId}/userVotes`)
        ).then(async (snapshot) => {
            const userVotesIds: string[] = []
            snapshot.forEach((doc) => userVotesIds.push(doc.id))
            return userVotesIds
        })
        progressUpdates(userVotes.length)

        const talkIds = new Set<string>()
        for (const name of await getTalkVotesCollections(projectId)) {
            const snapshot = await getDocs(
                collection(
                    fireStoreMainInstance,
                    `projects/${projectId}/${name}`
                )
            )
            snapshot.forEach((doc) => talkIds.add(doc.id))
        }

        const totalCount = userVotes.length + talkIds.size
        progressUpdates(totalCount)

        let deleteCount = 0

        for (const id of userVotes) {
            await deleteDoc(
                doc(
                    fireStoreMainInstance,
                    `projects/${projectId}/userVotes`,
                    id
                )
            )
            deleteCount += 1
            progressUpdates(totalCount, deleteCount)
        }

        // Read again: the setting may have been switched in the meantime
        const talkVotesCollections = await getTalkVotesCollections(projectId)
        for (const id of talkIds) {
            await deleteTalkVotes(projectId, id, talkVotesCollections)
            deleteCount += 1
            progressUpdates(totalCount, deleteCount)
        }

        // The setting may have been used for the first time during that loop,
        // which did not delete the private votes
        const lastCollections = await getTalkVotesCollections(projectId)
        if (lastCollections.length > talkVotesCollections.length) {
            for (const id of talkIds) {
                await deleteTalkVotes(projectId, id, lastCollections)
            }
        }

        // Again: it may have been computed from the votes not deleted yet.
        await deleteDoc(voteSummary)

        return true
    }
