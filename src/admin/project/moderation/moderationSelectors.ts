import { getAdminStateSelector } from '../../adminSelector'
import type { RootState } from '../../../store'
import { getUserSelector } from '../../auth/authSelectors'
import { getSelectedOrganizationSelector } from '../../organization/core/organizationSelectors'
import { getSelectedProjectSelector } from '../core/projectSelectors'
import type { AdminModerationState } from './moderationReducer'

const getModeration = (state: RootState): AdminModerationState =>
    getAdminStateSelector(state).adminModeration
const getModerationData = (state: RootState) => getModeration(state).data

export const getTextVotesSelector = (state: RootState) =>
    getModerationData(state).textVotes
export const isTextVotesLoadedSelector = (state: RootState) =>
    getModeration(state).textVotesLoaded
export const getTextVotesErrorSelector = (state: RootState) =>
    getModeration(state).textVotesError

/**
 * Whether the user can hide and show the comments of the event, as in the
 * `userVotes` rules of config/firestore.rules: its owner and members, and the
 * editors of its organization. `undefined` until the organization is loaded.
 */
export const canModerateSelector = (state: RootState): boolean | undefined => {
    const project = getSelectedProjectSelector(state)
    const userId = getUserSelector(state)?.uid
    if (!project || !userId) {
        return undefined
    }
    if (project.owner === userId || project.members?.includes(userId)) {
        return true
    }
    if (!project.organizationId) {
        return false
    }
    const organization = getSelectedOrganizationSelector(state)
    return organization
        ? (organization.editorUserIds ?? []).includes(userId)
        : undefined
}
