import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyInvites, INVITER_ERROR } from './applyInvites'
import type { InviteTarget } from './getInviteTarget'
import { getFirestoreMocksAndInit } from '../../testUtils/firestoreStub'
import { InvitationType } from '../../types/InvitationType'
import { arrayUnion, serverTimestamp } from '../../helpers/firebaseInit'

describe('applyInvites', () => {
    const INVITE_ID = '001'
    const USER_ID = '01404201sxqSA'
    const INVITER_ID = 'inviter'
    const projectTarget: InviteTarget = {
        type: InvitationType.ProjectInvitationType,
        id: 'projectId1',
    }
    const organizationTarget = (role?: string): InviteTarget => ({
        type: InvitationType.OrganizationInvitationType,
        id: 'orgId1',
        role,
    })
    const completed = { status: 'completed', updatedAt: serverTimestamp() }

    type Data = Record<string, unknown> | undefined
    const pendingInvite = { status: 'emailSent', originUserId: INVITER_ID }
    const mockDocs = (target: Data, invite: Data = pendingInvite) => {
        const mocks = getFirestoreMocksAndInit()
        mocks.get
            .mockResolvedValueOnce({ data: () => invite })
            .mockResolvedValueOnce({ data: () => target })
        return mocks
    }

    beforeEach(() => {
        vi.spyOn(console, 'log').mockImplementation(() => undefined)
    })

    it.each([
        ['owner', { owner: INVITER_ID }],
        ['member', { owner: 'someone', members: ['someone', INVITER_ID] }],
    ])('applies the invite of an event %s', async (_, project) => {
        const { collection, update, doc } = mockDocs(project)

        await applyInvites(INVITE_ID, projectTarget, USER_ID)

        expect(collection.mock.calls).toEqual([['projects'], ['invites']])
        expect(doc).toHaveBeenCalledWith(projectTarget.id)
        expect(doc).toHaveBeenCalledWith(INVITE_ID)
        expect(update.mock.calls).toEqual([
            [{ members: arrayUnion(USER_ID), updatedAt: serverTimestamp() }],
            [completed],
        ])
    })

    it.each([
        ['Viewer', ['viewerUserIds']],
        ['Editor', ['viewerUserIds', 'editorUserIds']],
        ['Admin', ['viewerUserIds', 'editorUserIds', 'adminUserIds']],
    ])(
        'applies the %s invite of an organization admin',
        async (role, fields) => {
            const { collection, update, doc } = mockDocs({
                adminUserIds: [INVITER_ID],
            })

            await applyInvites(INVITE_ID, organizationTarget(role), USER_ID)

            expect(collection.mock.calls).toEqual([
                ['organizations'],
                ['invites'],
            ])
            expect(doc).toHaveBeenCalledWith('orgId1')
            expect(update.mock.calls).toEqual([
                [
                    {
                        ...Object.fromEntries(
                            fields.map((field) => [field, arrayUnion(USER_ID)])
                        ),
                        updatedAt: serverTimestamp(),
                    },
                ],
                [completed],
            ])
        }
    )

    it.each<
        [string, InviteTarget, Record<string, unknown> | undefined, unknown]
    >([
        [
            'an author who is not in the event',
            projectTarget,
            { owner: 'someone', members: ['someone'] },
            INVITER_ID,
        ],
        [
            'an author who is not an admin of the organization',
            organizationTarget('Viewer'),
            { adminUserIds: ['someone'], editorUserIds: [INVITER_ID] },
            INVITER_ID,
        ],
        [
            'an invite without author',
            projectTarget,
            { members: [undefined] },
            undefined,
        ],
        ['a missing target', projectTarget, undefined, INVITER_ID],
    ])('marks as errored %s', async (_, target, data, inviterId) => {
        const { update } = mockDocs(data, {
            ...pendingInvite,
            originUserId: inviterId,
        })

        await applyInvites(INVITE_ID, target, USER_ID)

        expect(update.mock.calls).toEqual([
            [
                {
                    updatedAt: serverTimestamp(),
                    status: 'error',
                    error: INVITER_ERROR,
                },
            ],
        ])
    })

    it('marks the invite as errored when the update fails', async () => {
        const { update } = mockDocs({ owner: INVITER_ID })
        update.mockRejectedValueOnce('projects update rejected!')

        await applyInvites(INVITE_ID, projectTarget, USER_ID)

        expect(update.mock.calls.slice(1)).toEqual([
            [
                {
                    updatedAt: serverTimestamp(),
                    status: 'error',
                    error: '"projects update rejected!"',
                },
            ],
        ])
    })

    it.each([
        ['cancelled', undefined],
        ['completed', { ...pendingInvite, status: 'completed' }],
        ['errored', { ...pendingInvite, status: 'error' }],
    ])('leaves as it is an invite already %s', async (_, invite) => {
        const { get, update } = getFirestoreMocksAndInit()
        get.mockResolvedValueOnce({ data: () => invite })
        get.mockResolvedValueOnce({ data: () => ({ owner: INVITER_ID }) })

        await applyInvites(INVITE_ID, projectTarget, USER_ID)

        expect(update).not.toHaveBeenCalled()
    })

    it.each([
        ['Owner', 'Unknown role to process organization invite'],
        ['NOT A ROLE', 'Unknown role to process organization invite'],
        [undefined, 'Missing role for invite'],
    ])('never applies the organization role %s', async (role, message) => {
        const { update } = mockDocs({ adminUserIds: [INVITER_ID] })

        await expect(
            applyInvites(INVITE_ID, organizationTarget(role), USER_ID)
        ).rejects.toThrow(message)
        expect(update).not.toHaveBeenCalled()
    })
})
