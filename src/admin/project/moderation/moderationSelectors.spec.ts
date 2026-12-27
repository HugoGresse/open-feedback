import { describe, expect, test } from 'vitest'
import type { RootState } from '../../../store'
import { canModerateSelector } from './moderationSelectors'

const organization = {
    id: 'org',
    ownerUserId: 'orgOwner',
    adminUserIds: ['orgOwner', 'orgAdmin'],
    editorUserIds: ['orgOwner', 'orgAdmin', 'orgEditor'],
    viewerUserIds: ['orgOwner', 'orgAdmin', 'orgEditor', 'orgViewer'],
}

const stateOf = (
    uid: string | null,
    { hasOrganization = true, isLoaded = true } = {}
) =>
    // Only what the selector reads
    ({
        admin: {
            adminAuth: { user: uid && { uid } },
            adminProject: {
                selectedProjectId: 'event',
                data: {
                    projects: [
                        {
                            id: 'event',
                            owner: 'owner',
                            members: ['owner', 'member'],
                            ...(hasOrganization && { organizationId: 'org' }),
                        },
                    ],
                },
            },
            adminOrganization: {
                selectedOrganizationId: 'org',
                data: { organizations: isLoaded ? [organization] : [] },
            },
        },
    }) as unknown as RootState

describe('canModerateSelector', () => {
    test.each([
        ['owner', true],
        ['member', true],
        ['orgOwner', true],
        ['orgAdmin', true],
        ['orgEditor', true],
        ['orgViewer', false],
        ['superAdmin', false],
    ])('%s: %s', (uid, expected) => {
        expect(canModerateSelector(stateOf(uid))).toBe(expected)
    })

    test('is not known until the organization is loaded, but for a member', () => {
        const options = { isLoaded: false }
        expect(canModerateSelector(stateOf('orgEditor', options))).toBe(
            undefined
        )
        expect(canModerateSelector(stateOf('member', options))).toBe(true)
    })

    test('only the members moderate an event without organization', () => {
        const options = { hasOrganization: false }
        expect(canModerateSelector(stateOf('orgEditor', options))).toBe(false)
        expect(canModerateSelector(stateOf('member', options))).toBe(true)
    })

    test('is not known once signed out', () => {
        expect(canModerateSelector(stateOf(null))).toBe(undefined)
    })
})
