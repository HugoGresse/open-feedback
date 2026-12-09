import * as admin from 'firebase-admin'

/**
 * Storage folders that hold the files of one document, each ending with a
 * slash so that `projects/abc/` never matches `projects/abcd/...`.
 *
 * - `projects/{projectId}/`: event images (logo, favicon, speaker photos)
 *   uploaded by the admin (src/admin/project/utils/storage/uploadImage.ts).
 * - `organizations/{organizationId}/`: organization theme images, same upload.
 * - `uploads/{id}/`: legacy folder of the server-side resize, removed in
 *   #1637 (Nov 2024), shared by events and organizations: see
 *   isLegacyFolderShared.
 */
const ROOTS = ['projects', 'organizations', 'uploads'] as const
type Root = (typeof ROOTS)[number]

const FOLDER_PREFIX = new RegExp(`^(${ROOTS.join('|')})/[^/]+/$`)

const folder = (root: Root, id: string) => {
    // An empty id or one with a slash would widen the prefix to other docs.
    if (!id || id.includes('/')) {
        throw new Error(`Invalid storage folder id: "${id}"`)
    }
    return `${root}/${id}/`
}

/**
 * @param legacyFolderShared an organization has the same id, so the legacy
 * `uploads/{id}/` folder may hold its files: it is kept.
 */
export const projectStoragePrefixes = (
    projectId: string,
    legacyFolderShared: boolean
): string[] => [
    folder('projects', projectId),
    ...(legacyFolderShared ? [] : [folder('uploads', projectId)]),
]

/**
 * @param legacyFolderShared an event has the same id, so the legacy
 * `uploads/{id}/` folder may hold its files: it is kept.
 */
export const organizationStoragePrefixes = (
    organizationId: string,
    legacyFolderShared: boolean
): string[] => [
    folder('organizations', organizationId),
    ...(legacyFolderShared ? [] : [folder('uploads', organizationId)]),
]

/**
 * Events and organizations both wrote their legacy files to `uploads/{id}/`,
 * and both collections accept ids chosen by the client: when the other
 * collection has a doc with the same id, the folder cannot be attributed.
 */
export const isLegacyFolderShared = async (
    otherCollection: 'projects' | 'organizations',
    id: string
): Promise<boolean> => {
    const doc = await admin
        .firestore()
        .collection(otherCollection)
        .doc(id)
        .get()
    return doc.exists
}

const isNotFound = (error: unknown) =>
    (error as { code?: unknown } | null)?.code === 404

/**
 * Deletes every file under the given folder prefixes of the default bucket.
 * Every file is attempted (`force`) and every prefix settles before this
 * returns; a file already gone counts as deleted. Rejects with the other
 * errors, if any.
 */
export const deleteStoragePrefixes = async (prefixes: string[]) => {
    const invalid = prefixes.filter((prefix) => !FOLDER_PREFIX.test(prefix))
    if (invalid.length) {
        // An empty or partial prefix would delete other docs' files.
        throw new Error(`Invalid storage prefixes: ${invalid.join(', ')}`)
    }
    const bucket = admin.storage().bucket()
    const results = await Promise.allSettled(
        prefixes.map((prefix) => bucket.deleteFiles({ prefix, force: true }))
    )
    const errors = results
        .flatMap((result) =>
            result.status === 'rejected'
                ? // With `force`, deleteFiles rejects with the list of errors.
                  Array.isArray(result.reason)
                    ? result.reason
                    : [result.reason]
                : []
        )
        .filter((error) => !isNotFound(error))
    if (errors.length) {
        throw new AggregateError(
            errors,
            `Failed to delete files under ${prefixes.join(', ')}`
        )
    }
}
