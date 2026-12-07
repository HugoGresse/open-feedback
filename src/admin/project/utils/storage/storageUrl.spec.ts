import { describe, expect, test } from 'vitest'
import {
    buildPublicStorageUrl,
    findReplacedProjectImages,
    parseStorageUrl,
} from './storageUrl'

const bucket = 'openfeedback.appspot.com'
// What getDownloadURL returns, against the emulator or production.
const downloadUrl = (path: string, host = 'http://127.0.0.1:9199') =>
    `${host}/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media&token=abc-123`

describe('parseStorageUrl', () => {
    test.each([
        'projects/ev/a_logo.png',
        'projects/ev/a_my logo.png',
        'projects/ev/a_c++ & co.png',
        'projects/ev/a_100%.png',
        'projects/ev/a_100%25.png',
        'projects/ev/a_logo #1?.png',
        'projects/ev/a_événement 🎉.png',
        'projects/ev/a_ロゴ.png',
    ])('maps back the URLs built for %j', (path) => {
        const object = { bucket, path }
        expect(parseStorageUrl(buildPublicStorageUrl(bucket, path))).toEqual(
            object
        )
        expect(parseStorageUrl(downloadUrl(path))).toEqual(object)
        expect(
            parseStorageUrl(downloadUrl(path, 'http://localhost:9199'))
        ).toEqual(object)
        expect(
            parseStorageUrl(
                downloadUrl(path, 'https://firebasestorage.googleapis.com')
            )
        ).toEqual(object)
    })

    test.each([
        // Stored before buildPublicStorageUrl encoded the path.
        [
            `https://storage.googleapis.com/${bucket}/projects/ev/a_my logo.png`,
            'projects/ev/a_my logo.png',
        ],
        [
            `https://storage.googleapis.com/${bucket}/projects/ev/a_c++.png`,
            'projects/ev/a_c++.png',
        ],
        [
            `https://storage.googleapis.com/${bucket}/projects/ev/a_100%.png`,
            'projects/ev/a_100%.png',
        ],
        [
            `https://storage.googleapis.com/${bucket}/projects/ev/a_événement.png`,
            'projects/ev/a_événement.png',
        ],
        // "+" is never a space, in the path nor in the encoded download path.
        [
            `http://127.0.0.1:9199/v0/b/${bucket}/o/projects%2Fev%2Fa+b.png?alt=media`,
            'projects/ev/a+b.png',
        ],
        // Encoded "/" in a public URL is still a path separator.
        [
            `https://storage.googleapis.com/${bucket}/projects%2Fev%2Fa.png`,
            'projects/ev/a.png',
        ],
    ])('parses %s', (url, path) => {
        expect(parseStorageUrl(url)).toEqual({ bucket, path })
    })

    test('keeps the bucket of the URL', () => {
        expect(
            parseStorageUrl(
                'https://storage.googleapis.com/other-bucket/projects/ev/a.png'
            )
        ).toEqual({ bucket: 'other-bucket', path: 'projects/ev/a.png' })
    })

    test.each([
        undefined,
        null,
        42,
        '',
        'not a url',
        'projects/ev/a.png',
        `gs://${bucket}/projects/ev/a.png`,
        'https://openfeedback.io/favicon-32x32.png',
        `https://openfeedback.io/${bucket}/projects/ev/a.png`,
        'https://storage.googleapis.com/',
        `https://storage.googleapis.com/${bucket}`,
        `https://storage.googleapis.com/${bucket}/`,
        // Download URL of the bucket, or with an unencoded "/" in the path.
        `http://127.0.0.1:9199/v0/b/${bucket}/o`,
        `http://127.0.0.1:9199/v0/b/${bucket}/o/projects/ev/a.png`,
    ])('ignores %j', (url) => {
        expect(parseStorageUrl(url)).toBeNull()
    })
})

describe('buildPublicStorageUrl', () => {
    test('encodes each path segment', () => {
        expect(
            buildPublicStorageUrl(bucket, 'projects/ev/a_my logo #1+é.png')
        ).toBe(
            `https://storage.googleapis.com/${bucket}/projects/ev/a_my%20logo%20%231%2B%C3%A9.png`
        )
    })
})

describe('findReplacedProjectImages', () => {
    const fields = ['favicon', 'logoSmall'] as const
    const url = (path: string) => buildPublicStorageUrl(bucket, path)
    const find = (
        before: Partial<Record<(typeof fields)[number], unknown>>,
        after: Partial<Record<(typeof fields)[number], unknown>>
    ) => findReplacedProjectImages('ev', bucket, before, after, fields)

    test('returns the project images whose URL changed', () => {
        expect(
            find(
                {
                    favicon: url('projects/ev/old_my favicon.png'),
                    logoSmall: downloadUrl('projects/ev/old_logo.png'),
                },
                {
                    favicon: url('projects/ev/new_favicon.png'),
                    logoSmall: url('projects/ev/new_logo.png'),
                }
            )
        ).toEqual([
            'projects/ev/old_my favicon.png',
            'projects/ev/old_logo.png',
        ])
    })

    test('returns an image removed from the project', () => {
        expect(
            find({ favicon: url('projects/ev/old.png') }, { favicon: '' })
        ).toEqual(['projects/ev/old.png'])
    })

    test('keeps unchanged images and fields left out of the update', () => {
        const images = {
            favicon: url('projects/ev/f.png'),
            logoSmall: url('projects/ev/l.png'),
        }
        expect(find(images, images)).toEqual([])
        expect(find(images, {})).toEqual([])
        expect(find(images, { favicon: undefined })).toEqual([])
    })

    test('keeps an image still used by the other field', () => {
        const shared = url('projects/ev/shared.png')
        expect(
            find(
                { favicon: shared, logoSmall: shared },
                { favicon: url('projects/ev/new.png'), logoSmall: shared }
            )
        ).toEqual([])
    })

    test('keeps an image still used by a field left out of the update', () => {
        const shared = url('projects/ev/shared.png')
        expect(
            find(
                { favicon: shared, logoSmall: shared },
                { favicon: url('projects/ev/new.png') }
            )
        ).toEqual([])
    })

    test.each([
        [
            'the legacy raw URL',
            `https://storage.googleapis.com/${bucket}/projects/ev/a_my logo.png`,
        ],
        ['with a trailing space', `${url('projects/ev/a_my logo.png')} `],
        ['with a query string', `${url('projects/ev/a_my logo.png')}?v=2`],
        ['as a download URL', downloadUrl('projects/ev/a_my logo.png')],
        [
            'as a download URL with another token',
            downloadUrl('projects/ev/a_my logo.png').replace('abc-123', 'xyz'),
        ],
    ])('keeps an image still used, spelled %s', (_name, sameFile) => {
        const current = url('projects/ev/a_my logo.png')
        // Same field, other spelling of the same file.
        expect(find({ favicon: current }, { favicon: sameFile })).toEqual([])
        // Other field, other spelling of the same file.
        expect(
            find(
                { favicon: current, logoSmall: sameFile },
                { favicon: url('projects/ev/new.png'), logoSmall: sameFile }
            )
        ).toEqual([])
    })

    test('deletes a file used by both fields only once', () => {
        const shared = url('projects/ev/shared.png')
        const next = url('projects/ev/new.png')
        expect(
            find(
                { favicon: shared, logoSmall: shared },
                { favicon: next, logoSmall: next }
            )
        ).toEqual(['projects/ev/shared.png'])
    })

    test.each([
        ['an organization image', url('organizations/org/logo.png')],
        ['another project image', url('projects/other/logo.png')],
        ['a project with a prefixed ID', url('projects/ev2/logo.png')],
        ['a nested path', url('projects/ev/nested/logo.png')],
        ['a user image', url('users/ev/logo.png')],
        [
            'another bucket',
            'https://storage.googleapis.com/other-bucket/projects/ev/logo.png',
        ],
        ['a default image', 'https://openfeedback.io/favicon-32x32.png'],
        ['an unset image', undefined],
        ['a non-string value', 42],
    ])('keeps %s', (_name, oldUrl) => {
        expect(
            find({ favicon: oldUrl }, { favicon: url('projects/ev/new.png') })
        ).toEqual([])
    })
})
