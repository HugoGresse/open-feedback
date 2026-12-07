import { deleteObject, ref } from 'firebase/storage'
import { storage } from './firebaseStorage.ts'
import { findReplacedProjectImages } from './storageUrl.ts'
import type { AppThunk } from '../../../../store'

const deleteImageIfPossible = (storagePath: string) =>
    deleteObject(ref(storage, storagePath)).catch((error: unknown) => {
        // Best effort: the project is already saved, a leftover file only
        // costs storage.
        // biome-ignore lint/suspicious/noConsole: intentional log
        console.warn(`Failed to delete replaced image ${storagePath}:`, error)
    })

/**
 * Deletes the images of the project replaced by an update (see
 * findReplacedProjectImages for which ones may be deleted).
 */
export const deleteOldFilesIfNewValueDiffer =
    <K extends string>(
        projectId: string,
        oldObject: Partial<Record<K, unknown>> | null | undefined,
        newObject: Partial<Record<K, unknown>> | null | undefined,
        keyArray: readonly K[]
    ): AppThunk =>
    () => {
        if (!oldObject || !newObject) {
            return
        }
        let bucket: string
        try {
            bucket = ref(storage).bucket
        } catch (error) {
            // No default bucket configured: nothing of ours to delete.
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.warn('Skipped replaced image cleanup:', error)
            return
        }
        findReplacedProjectImages(
            projectId,
            bucket,
            oldObject,
            newObject,
            keyArray
        ).forEach(deleteImageIfPossible)
    }
