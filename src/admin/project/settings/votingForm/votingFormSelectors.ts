import { getAdminStateSelector } from '../../../adminSelector'
import { createAppSelector, type RootState } from '../../../../store'
import type { VoteItem } from '../../../../core/models'
import {
    getSelectedProjectIdSelector,
    getSelectedProjectSelector,
} from '../../core/projectSelectors'
import { getSelectedOrganizationSelector } from '../../../organization/core/organizationSelectors'
import { hasMissingLabel } from './scaleSettings'
import type { VotingFormState } from './votingFormReducer'

const getVotingForm = (state: RootState): VotingFormState =>
    getAdminStateSelector(state).adminVotingForm

export const getVoteItemsSelector = (state: RootState): VoteItem[] =>
    getVotingForm(state).voteItems
/** The items without the edits not saved yet. */
export const getSavedVoteItemsSelector = (state: RootState): VoteItem[] =>
    getVotingForm(state).loadedItems
/** Whether a save is running and nothing changed since it started. */
export const isFormBeingSavedSelector = (
    state: RootState,
    documentId: string
): boolean => {
    const votingForm = getVotingForm(state)
    return (
        votingForm.documentId === documentId &&
        votingForm.ongoingSave?.formItems === votingForm.voteItems
    )
}
export const isSavingVotingFormSelector = (state: RootState): boolean =>
    getVotingForm(state).ongoingSave !== null
export const shouldConfirmSaveSelector = (state: RootState): boolean =>
    getVotingForm(state).shouldConfirmSave
/** A scale without a name, or without the text of a step, can't be saved. */
export const hasIncompleteScaleSelector = (state: RootState): boolean =>
    getVoteItemsSelector(state).some(
        ({ name, scale }) =>
            !!scale && (!name?.trim() || hasMissingLabel(scale))
    )
/** The chip colors of the project or the organization being edited. */
export const getChipColorsSelector = (state: RootState) =>
    (getSelectedProjectIdSelector(state)
        ? getSelectedProjectSelector(state)
        : getSelectedOrganizationSelector(state)
    )?.chipColors

// A missing position compares like `undefined` did in the untyped code: every
// comparison is false and every subtraction NaN.
const positionOf = (item: VoteItem): number => item.position ?? NaN

// MEMOIZED

export const getSortedVoteItemsSelector = createAppSelector(
    [getVoteItemsSelector],
    (voteItems) =>
        voteItems.sort((a, b) => {
            return positionOf(a) > positionOf(b) ? 1 : -1
        })
)

export const getBooleanVoteItemsSelector = createAppSelector(
    [getSortedVoteItemsSelector],
    (voteItems) => {
        return voteItems
            .filter((item) => item.type === 'boolean')
            .sort((a, b) => positionOf(a) - positionOf(b))
    }
)

export const getScaleVoteItemsSelector = createAppSelector(
    [getSortedVoteItemsSelector],
    (voteItems) => voteItems.filter((item) => item.type === 'scale')
)

export const getCommentVoteItemSelector = createAppSelector(
    [getSortedVoteItemsSelector],
    (voteItems) => {
        return voteItems.filter((item) => item.type === 'text')
    }
)
