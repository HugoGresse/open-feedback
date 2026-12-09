import { beforeEach, describe, expect, it, vi } from 'vitest'
import firebaseFunctionsTest from 'firebase-functions-test'
import { HttpsError } from 'firebase-functions/v2/https'
import { deleteProject } from './deleteProject'

const fake = vi.hoisted(() => ({
    project: null as null | {
        name: string
        owner: string
        organizationId?: string
    },
    organization: {
        ownerUserId: 'orgOwner',
        editorUserIds: ['orgEditor'],
        adminUserIds: ['orgAdmin'],
    },
    storagePrefixes: [] as string[],
    firestoreDeletes: [] as string[],
    deleteFiles: vi.fn(),
}))

vi.mock('../helpers/getProject', () => ({
    getProject: async (id: string) => {
        if (!fake.project) {
            throw new HttpsError('not-found', 'Project has not been found.')
        }
        return { ...fake.project, id }
    },
}))

vi.mock('../helpers/getOrganization', () => ({
    getOrganization: async (id: string) => ({ ...fake.organization, id }),
}))

vi.mock('firebase-tools', () => ({
    default: {
        firestore: {
            delete: async (path: string) => {
                fake.firestoreDeletes.push(path)
            },
        },
    },
}))

vi.mock('firebase-admin', () => ({
    storage: () => ({ bucket: () => ({ deleteFiles: fake.deleteFiles }) }),
}))

const callDelete = async (data: unknown, uid: string | null = 'owner') =>
    firebaseFunctionsTest().wrap(deleteProject)({
        data,
        auth: uid ? { uid, token: {} } : undefined,
    } as never)

beforeEach(() => {
    fake.project = { name: 'Event', owner: 'owner' }
    fake.storagePrefixes = []
    fake.firestoreDeletes = []
    fake.deleteFiles
        .mockReset()
        .mockImplementation(async ({ prefix }: { prefix: string }) => {
            fake.storagePrefixes.push(prefix)
        })
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
})

describe('deleteProject', () => {
    it('deletes the event images, legacy uploads and Firestore doc', async () => {
        await expect(callDelete({ projectId: 'p1' })).resolves.toBe(
            'Delete successful'
        )

        expect(fake.storagePrefixes.sort()).toEqual([
            'projects/p1/',
            'uploads/p1/',
        ])
        expect(fake.firestoreDeletes).toEqual(['/projects/p1'])
    })

    it.each(['orgOwner', 'orgEditor', 'orgAdmin'])(
        'lets the organization %s delete an event of the organization',
        async (uid) => {
            fake.project = {
                name: 'Event',
                owner: 'someoneElse',
                organizationId: 'org1',
            }

            await expect(callDelete({ projectId: 'p1' }, uid)).resolves.toBe(
                'Delete successful'
            )
            // Never the organization's own images, shared by its events.
            expect(fake.storagePrefixes.sort()).toEqual([
                'projects/p1/',
                'uploads/p1/',
            ])
        }
    )

    it('refuses anyone else and deletes nothing', async () => {
        await expect(
            callDelete({ projectId: 'p1' }, 'stranger')
        ).rejects.toMatchObject({ code: 'permission-denied' })
        expect(fake.deleteFiles).not.toHaveBeenCalled()
        expect(fake.firestoreDeletes).toEqual([])
    })

    it('refuses unauthenticated calls', async () => {
        await expect(
            callDelete({ projectId: 'p1' }, null)
        ).rejects.toMatchObject({ code: 'unauthenticated' })
        expect(fake.deleteFiles).not.toHaveBeenCalled()
    })

    it('keeps the Firestore doc when the storage cleanup fails', async () => {
        fake.deleteFiles.mockRejectedValue(new Error('storage down'))

        await expect(callDelete({ projectId: 'p1' })).rejects.toThrow()
        expect(fake.firestoreDeletes).toEqual([])
    })
})
