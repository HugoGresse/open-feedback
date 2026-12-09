import * as admin from 'firebase-admin'

/**
 * Storage folders that hold the files of one document, each ending with a
 * slash so that `projects/abc/` never matches `projects/abcd/...`.
 *
 * - `projects/{projectId}/`: event images (logo, favicon, speaker photos)
 *   uploaded by the admin (src/admin/project/utils/storage/uploadImage.ts).
 * - `organizations/{organizationId}/`: organization theme images, same upload.
 * - `uploads/{id}/`: legacy folder of the server-side resize, removed in
 *   #1637 (Nov 2024), shared by events and organizations.
 */
const folder = (root: string, id: string) => {
    // An empty id or one with a slash would widen the prefix to other docs.
    if (!id || id.includes('/')) {
        throw new Error(`Invalid storage folder id: "${id}"`)
    }
    return `${root}/${id}/`
}

export const projectStoragePrefixes = (projectId: string): string[] => [
    folder('projects', projectId),
    folder('uploads', projectId),
]

export const organizationStoragePrefixes = (
    organizationId: string
): string[] => [
    folder('organizations', organizationId),
    folder('uploads', organizationId),
]

/** Deletes every file under the given prefixes of the default bucket. */
export const deleteStoragePrefixes = async (prefixes: string[]) => {
    const bucket = admin.storage().bucket()
    await Promise.all(prefixes.map((prefix) => bucket.deleteFiles({ prefix })))
}
