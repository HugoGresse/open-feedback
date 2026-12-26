import type { UserRecord } from 'firebase-admin/auth'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getReportRecipients, MAX_RECIPIENTS } from './getReportRecipients'

const fake = vi.hoisted(() => ({
    organization: {} as Record<string, unknown>,
    getOrganization: vi.fn(),
}))
vi.mock('../helpers/getOrganization', () => ({
    getOrganization: fake.getOrganization,
}))

const users: Record<string, Partial<UserRecord>> = {
    owner: { email: 'owner@example.com', emailVerified: true },
    member: { email: 'member@example.com', emailVerified: true },
    sameEmail: { email: 'owner@example.com', emailVerified: true },
    unverified: { email: 'victim@example.com', emailVerified: false },
    disabled: {
        email: 'gone@example.com',
        emailVerified: true,
        disabled: true,
    },
    phone: { phoneNumber: '+33600000000', emailVerified: false },
    orgOwner: { email: 'org-owner@example.com', emailVerified: true },
    orgAdmin: { email: 'org-admin@example.com', emailVerified: true },
    orgEditor: { email: 'org-editor@example.com', emailVerified: true },
}

const getUsers = vi.fn(async (identifiers: { uid?: string }[]) => ({
    users: identifiers.flatMap(({ uid }) =>
        uid && users[uid] ? [{ uid, ...users[uid] } as UserRecord] : []
    ),
    notFound: [],
}))

const recipientsOf = (project: {
    owner: string
    members: string[]
    organizationId?: string
}) =>
    getReportRecipients(
        { getUsers: getUsers as never },
        {
            id: 'p1',
            name: 'Event',
            ...project,
        }
    )

beforeEach(() => {
    getUsers.mockClear()
    fake.getOrganization.mockReset().mockResolvedValue({
        ownerUserId: 'orgOwner',
        adminUserIds: ['orgOwner', 'orgAdmin'],
        editorUserIds: ['orgEditor'],
    })
})

describe('getReportRecipients', () => {
    it('returns the owner and the members once each', async () => {
        await expect(
            recipientsOf({
                owner: 'owner',
                members: ['owner', 'member', 'sameEmail'],
            })
        ).resolves.toEqual([
            { uid: 'owner', email: 'owner@example.com' },
            { uid: 'member', email: 'member@example.com' },
        ])
    })

    it('leaves out who has no verified email or a disabled account', async () => {
        await expect(
            recipientsOf({
                owner: 'unverified',
                members: ['disabled', 'phone', 'deleted', 'member'],
            })
        ).resolves.toEqual([{ uid: 'member', email: 'member@example.com' }])
    })

    it('ignores invalid uids, which would fail the whole lookup', async () => {
        await expect(
            recipientsOf({
                owner: 'owner',
                members: ['', 'x'.repeat(129), null as never],
            })
        ).resolves.toEqual([{ uid: 'owner', email: 'owner@example.com' }])
        expect(getUsers).toHaveBeenCalledWith([{ uid: 'owner' }])
    })

    it('writes to a limited number of members, the owner first', async () => {
        await recipientsOf({
            owner: 'owner',
            members: Array.from({ length: 150 }, (_, i) => `member${i}`),
        })
        expect(getUsers).toHaveBeenCalledTimes(1)
        const [uids] = getUsers.mock.calls[0]
        expect(uids).toHaveLength(MAX_RECIPIENTS)
        expect(uids[0]).toEqual({ uid: 'owner' })
    })

    it('does not write to the organization when a member is reachable', async () => {
        await recipientsOf({
            owner: 'owner',
            members: [],
            organizationId: 'org1',
        })
        expect(fake.getOrganization).not.toHaveBeenCalled()
    })

    it('falls back to the organization owner and admins', async () => {
        await expect(
            recipientsOf({
                owner: 'phone',
                members: ['unverified'],
                organizationId: 'org1',
            })
        ).resolves.toEqual([
            { uid: 'orgOwner', email: 'org-owner@example.com' },
            { uid: 'orgAdmin', email: 'org-admin@example.com' },
        ])
    })

    it('has nobody to write to without an organization', async () => {
        await expect(
            recipientsOf({ owner: 'phone', members: [] })
        ).resolves.toEqual([])
    })
})
