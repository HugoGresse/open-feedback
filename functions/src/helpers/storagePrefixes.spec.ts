import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
    deleteStoragePrefixes,
    isLegacyFolderShared,
    organizationStoragePrefixes,
    projectStoragePrefixes,
} from './storagePrefixes'

const fake = vi.hoisted(() => ({
    deleteFiles: vi.fn(),
    bucket: vi.fn(),
    existingDocs: [] as string[],
}))

vi.mock('firebase-admin', () => ({
    storage: () => ({ bucket: fake.bucket }),
    firestore: () => ({
        collection: (name: string) => ({
            doc: (id: string) => ({
                get: async () => ({
                    exists: fake.existingDocs.includes(`${name}/${id}`),
                }),
            }),
        }),
    }),
}))

beforeEach(() => {
    fake.deleteFiles.mockReset().mockResolvedValue(undefined)
    fake.bucket.mockReset().mockReturnValue({ deleteFiles: fake.deleteFiles })
    fake.existingDocs = []
})

// What a bucket prefix listing matches: the object name starts with it.
const matches = (prefixes: string[], path: string) =>
    prefixes.some((prefix) => path.startsWith(prefix))

describe('projectStoragePrefixes', () => {
    it('covers the event folder and the legacy uploads folder', () => {
        expect(projectStoragePrefixes('abc', false)).toEqual([
            'projects/abc/',
            'uploads/abc/',
        ])
    })

    it('keeps the legacy folder when an organization has the same id', () => {
        expect(projectStoragePrefixes('abc', true)).toEqual(['projects/abc/'])
    })

    it('matches only the files of that event', () => {
        const prefixes = projectStoragePrefixes('abc', false)
        expect(matches(prefixes, 'projects/abc/x1_logo.png')).toBe(true)
        expect(matches(prefixes, 'uploads/abc/logo.png')).toBe(true)
        expect(matches(prefixes, 'projects/abcd/x1_logo.png')).toBe(false)
        expect(matches(prefixes, 'uploads/abcd/logo.png')).toBe(false)
        expect(matches(prefixes, 'organizations/abc/x1_logo.png')).toBe(false)
        expect(matches(prefixes, 'users/abc/avatar.png')).toBe(false)
    })

    it.each(['', 'a/b', '/'])('refuses the id "%s"', (id) => {
        expect(() => projectStoragePrefixes(id, false)).toThrow()
    })
})

describe('organizationStoragePrefixes', () => {
    it('covers the organization folder and the legacy uploads folder', () => {
        expect(organizationStoragePrefixes('org1', false)).toEqual([
            'organizations/org1/',
            'uploads/org1/',
        ])
    })

    it('keeps the legacy folder when an event has the same id', () => {
        expect(organizationStoragePrefixes('org1', true)).toEqual([
            'organizations/org1/',
        ])
    })

    it('matches only the files of that organization', () => {
        const prefixes = organizationStoragePrefixes('org1', false)
        expect(matches(prefixes, 'organizations/org1/x1_logo.png')).toBe(true)
        expect(matches(prefixes, 'organizations/org10/x1_logo.png')).toBe(false)
        expect(matches(prefixes, 'projects/org1/x1_logo.png')).toBe(false)
    })

    it.each(['', 'a/b'])('refuses the id "%s"', (id) => {
        expect(() => organizationStoragePrefixes(id, false)).toThrow()
    })
})

describe('isLegacyFolderShared', () => {
    it('is true only when the other collection has a doc with that id', async () => {
        fake.existingDocs = ['organizations/abc']

        await expect(
            isLegacyFolderShared('organizations', 'abc')
        ).resolves.toBe(true)
        await expect(isLegacyFolderShared('projects', 'abc')).resolves.toBe(
            false
        )
    })
})

describe('deleteStoragePrefixes', () => {
    it('deletes every file of every prefix of the default bucket', async () => {
        await deleteStoragePrefixes(['projects/abc/', 'uploads/abc/'])

        expect(fake.bucket).toHaveBeenCalledWith()
        expect(fake.deleteFiles.mock.calls).toEqual([
            [{ prefix: 'projects/abc/', force: true }],
            [{ prefix: 'uploads/abc/', force: true }],
        ])
    })

    it.each([
        [''],
        ['projects/'],
        ['projects/abc'],
        ['projects/a/b/'],
        ['users/abc/'],
    ])('refuses the prefix "%s" and deletes nothing', async (prefix) => {
        await expect(
            deleteStoragePrefixes(['projects/abc/', prefix])
        ).rejects.toThrow('Invalid storage prefixes')
        expect(fake.deleteFiles).not.toHaveBeenCalled()
    })

    it('waits for every prefix before rejecting with their errors', async () => {
        let finishSecond: () => void = () => undefined
        fake.deleteFiles
            .mockRejectedValueOnce([new Error('one file failed')])
            .mockImplementationOnce(
                () =>
                    new Promise<void>((resolve) => {
                        finishSecond = resolve
                    })
            )

        let settled = false
        const deletion = deleteStoragePrefixes([
            'projects/abc/',
            'uploads/abc/',
        ]).finally(() => {
            settled = true
        })
        await Promise.resolve()
        await Promise.resolve()
        expect(settled).toBe(false)

        finishSecond()
        await expect(deletion).rejects.toMatchObject({
            errors: [new Error('one file failed')],
        })
    })

    it('counts a file already deleted as deleted', async () => {
        fake.deleteFiles.mockRejectedValueOnce([
            Object.assign(new Error('No such object'), { code: 404 }),
        ])

        await expect(
            deleteStoragePrefixes(['projects/abc/'])
        ).resolves.toBeUndefined()
    })
})
