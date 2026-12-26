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

    const mockTarget = (data: Record<string, unknown> | undefined) => {
        const mocks = getFirestoreMocksAndInit()
        mocks.get.mockResolvedValue({ data: () => data })
        return mocks
    }

    beforeEach(() => {
        vi.spyOn(console, 'log').mockImplementation(() => undefined)
    })

    it.each([
        ['owner', { owner: INVITER_ID }],
        ['member', { owner: 'someone', members: ['someone', INVITER_ID] }],
    ])('applies the invite of an event %s', async (_, project) => {
        const { update, doc } = mockTarget(project)

        await applyInvites(INVITE_ID, projectTarget, USER_ID, INVITER_ID)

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
            const { update, doc } = mockTarget({ adminUserIds: [INVITER_ID] })

            await applyInvites(
                INVITE_ID,
                organizationTarget(role),
                USER_ID,
                INVITER_ID
            )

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
        const { update } = mockTarget(data)

        await applyInvites(INVITE_ID, target, USER_ID, inviterId)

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
        const { update } = mockTarget({ owner: INVITER_ID })
        update.mockRejectedValueOnce('projects update rejected!')

        await applyInvites(INVITE_ID, projectTarget, USER_ID, INVITER_ID)

        expect(update).toHaveBeenLastCalledWith({
            updatedAt: serverTimestamp(),
            status: 'error',
            error: '"projects update rejected!"',
        })
    })

    it.each([
        ['Owner', 'Unknown role to process organization invite'],
        ['NOT A ROLE', 'Unknown role to process organization invite'],
        [undefined, 'Missing role for invite'],
    ])('never applies the organization role %s', async (role, message) => {
        const { update } = mockTarget({ adminUserIds: [INVITER_ID] })

        await expect(
            applyInvites(
                INVITE_ID,
                organizationTarget(role),
                USER_ID,
                INVITER_ID
            )
        ).rejects.toThrow(message)
        expect(update).not.toHaveBeenCalled()
    })
})
