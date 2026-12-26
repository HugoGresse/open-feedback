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
    existingDocs: [] as string[],
    storagePrefixes: [] as string[],
    firestoreDeletes: [] as string[],
    invites: {} as Record<string, string>,
    deleteInvite: vi.fn(),
    getProject: vi.fn(),
    deleteFiles: vi.fn(),
}))

vi.mock('../helpers/getProject', () => ({ getProject: fake.getProject }))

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
    firestore: () => ({
        collection: (name: string) => ({
            doc: (id: string) => ({
                get: async () => ({
                    exists: fake.existingDocs.includes(`${name}/${id}`),
                }),
            }),
            where: (field: string, _operator: string, value: string) => ({
                get: async () => ({
                    docs: Object.entries(name === 'invites' ? fake.invites : {})
                        .filter(
                            ([, projectId]) =>
                                field === 'projectId' && projectId === value
                        )
                        .map(([id]) => ({ ref: `${name}/${id}` })),
                }),
            }),
        }),
        bulkWriter: () => ({
            delete: fake.deleteInvite,
            close: async () => undefined,
        }),
    }),
}))

const callDelete = async (data: unknown, uid: string | null = 'owner') =>
    firebaseFunctionsTest().wrap(deleteProject)({
        data,
        auth: uid ? { uid, token: {} } : undefined,
    } as never)

beforeEach(() => {
    fake.project = { name: 'Event', owner: 'owner' }
    fake.existingDocs = []
    fake.storagePrefixes = []
    fake.firestoreDeletes = []
    fake.invites = { i1: 'p1', i2: 'other', i3: 'p1' }
    fake.deleteInvite.mockReset().mockResolvedValue(undefined)
    fake.getProject.mockReset().mockImplementation(async (id: string) => {
        if (!fake.project) {
            throw new HttpsError('not-found', 'Project has not been found.')
        }
        return { ...fake.project, id }
    })
    fake.deleteFiles
        .mockReset()
        .mockImplementation(async ({ prefix }: { prefix: string }) => {
            fake.storagePrefixes.push(prefix)
        })
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
})

const expectNothingDeleted = () => {
    expect(fake.deleteFiles).not.toHaveBeenCalled()
    expect(fake.firestoreDeletes).toEqual([])
    expect(fake.deleteInvite).not.toHaveBeenCalled()
}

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

    it('deletes the invites of the event, not the ones of another', async () => {
        await callDelete({ projectId: 'p1' })

        expect(fake.deleteInvite.mock.calls).toEqual([
            ['invites/i1'],
            ['invites/i3'],
        ])
    })

    it('keeps the event when an invite cannot be deleted', async () => {
        let isOtherInviteDeleted = false
        fake.deleteInvite
            .mockRejectedValueOnce(new Error('firestore down'))
            .mockImplementationOnce(async () => {
                await new Promise((resolve) => setTimeout(resolve, 10))
                isOtherInviteDeleted = true
            })

        await expect(callDelete({ projectId: 'p1' })).rejects.toThrow(
            'firestore down'
        )
        expect(isOtherInviteDeleted).toBe(true)
        expect(fake.firestoreDeletes).toEqual([])
    })

    it('keeps the legacy folder of an organization with the same id', async () => {
        fake.existingDocs = ['organizations/p1']

        await expect(callDelete({ projectId: 'p1' })).resolves.toBe(
            'Delete successful'
        )
        expect(fake.storagePrefixes).toEqual(['projects/p1/'])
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
        expectNothingDeleted()
    })

    it('refuses a stranger on an organization event', async () => {
        fake.project = {
            name: 'Event',
            owner: 'someoneElse',
            organizationId: 'org1',
        }

        await expect(
            callDelete({ projectId: 'p1' }, 'stranger')
        ).rejects.toMatchObject({ code: 'permission-denied' })
        expectNothingDeleted()
    })

    it('refuses unauthenticated calls', async () => {
        await expect(
            callDelete({ projectId: 'p1' }, null)
        ).rejects.toMatchObject({ code: 'unauthenticated' })
        expectNothingDeleted()
    })

    it.each([
        ['a path to another doc', { projectId: 'x/userVotes/p1' }],
        ['an empty id', { projectId: '' }],
        ['a non-string id', { projectId: 42 }],
        ['no data', null],
    ])('refuses %s before reading anything', async (_, data) => {
        await expect(callDelete(data)).rejects.toMatchObject({
            code: 'invalid-argument',
        })
        expect(fake.getProject).not.toHaveBeenCalled()
        expectNothingDeleted()
    })

    it('reports a missing project and deletes nothing', async () => {
        fake.project = null

        await expect(callDelete({ projectId: 'p1' })).rejects.toMatchObject({
            code: 'not-found',
        })
        expectNothingDeleted()
    })

    it('keeps the Firestore doc when the storage cleanup fails', async () => {
        fake.deleteFiles.mockRejectedValue([new Error('storage down')])

        await expect(callDelete({ projectId: 'p1' })).rejects.toThrow(
            'Failed to delete files under projects/p1/, uploads/p1/'
        )
        expect(fake.deleteFiles).toHaveBeenCalledTimes(2)
        expect(fake.firestoreDeletes).toEqual([])
        expect(fake.deleteInvite).not.toHaveBeenCalled()
    })
})
