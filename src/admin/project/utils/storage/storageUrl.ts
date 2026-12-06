// Pure helpers for the image URLs the admin stores on projects (favicon,
// logoSmall). No Firebase import: unit tested without an app or emulator.

export type StorageObject = { bucket: string; path: string }

// Firebase download URL, as getDownloadURL returns it (production host or
// emulator): /v0/b/{bucket}/o/{encodedPath}
const DOWNLOAD_URL_PATH = /^\/v0\/b\/([^/]+)\/o\/([^/]+)$/

/**
 * decodeURIComponent that keeps malformed escapes as they are instead of
 * throwing: public URLs stored before buildPublicStorageUrl encoded the path
 * may contain a raw "%" (e.g. "100%.png").
 */
const safeDecode = (value: string): string =>
    value.replace(/(?:%[0-9A-Fa-f]{2})+/g, (escapes) => {
        try {
            return decodeURIComponent(escapes)
        } catch {
            return escapes
        }
    })

/**
 * The public URL of an uploaded file. Each path segment is encoded so that a
 * file name with a space, "#", "?" or "%" gives a URL that loads the file and
 * that parseStorageUrl maps back to the same path.
 */
export const buildPublicStorageUrl = (bucket: string, path: string): string =>
    `https://storage.googleapis.com/${bucket}/${path
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`

/**
 * Extracts the bucket and object path from the URL formats the admin stores:
 *  - public URL: https://storage.googleapis.com/{bucket}/{path}
 *    (path encoded per segment, or raw for URLs stored before that)
 *  - download URL, used with the emulators:
 *    http://127.0.0.1:9199/v0/b/{bucket}/o/{encodedPath}?alt=media&token=…
 * A "+" is a literal plus in both: neither format encodes spaces as "+".
 * Returns null for anything else.
 */
export const parseStorageUrl = (value: unknown): StorageObject | null => {
    if (typeof value !== 'string') {
        return null
    }
    let url: URL
    try {
        url = new URL(value)
    } catch {
        return null
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        return null
    }

    if (url.hostname === 'storage.googleapis.com') {
        const [, bucket, ...path] = url.pathname.split('/')
        const decodedPath = safeDecode(path.join('/'))
        return bucket && decodedPath
            ? { bucket: safeDecode(bucket), path: decodedPath }
            : null
    }

    const match = url.pathname.match(DOWNLOAD_URL_PATH)
    if (!match) {
        return null
    }
    return { bucket: safeDecode(match[1]), path: safeDecode(match[2]) }
}

// Identifies a storage object whatever the spelling of its URL (raw or
// encoded path, public or download URL, query string, token).
const objectKey = (url: unknown): string | null => {
    const object = parseStorageUrl(url)
    return object ? `${object.bucket}/${object.path}` : null
}

/**
 * Storage paths of the images replaced by a project update that can be
 * deleted: files of the given bucket uploaded for this project
 * (projects/{projectId}/{file}, the only place the storage rules let the
 * admin write project images), and never a file still used by one of the
 * fields after the update, compared by object and not by URL spelling.
 * A field left out of the update (undefined) keeps its value: the update is
 * merged into the project.
 * Organization images (organizations/{orgId}/…) are copied onto the projects
 * created in the organization, so they are never deleted from here.
 * Other references to a project file (a speaker photo, another project) are
 * not checked: the admin only gets there by pasting the URL by hand.
 */
export const findReplacedProjectImages = <K extends string>(
    projectId: string,
    bucket: string,
    before: Partial<Record<K, unknown>>,
    after: Partial<Record<K, unknown>>,
    fields: readonly K[]
): string[] => {
    const folder = `projects/${projectId}/`
    const stillUsed = new Set(
        fields.map((field) =>
            objectKey(after[field] === undefined ? before[field] : after[field])
        )
    )
    const paths = fields
        .map((field) => parseStorageUrl(before[field]))
        .filter(
            (object): object is StorageObject =>
                object !== null &&
                object.bucket === bucket &&
                object.path.startsWith(folder) &&
                /^[^/]+$/.test(object.path.slice(folder.length)) &&
                !stillUsed.has(`${object.bucket}/${object.path}`)
        )
        .map((object) => object.path)
    return [...new Set(paths)]
}
