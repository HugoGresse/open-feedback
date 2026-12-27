import {
    ADD_VOTEITEM,
    DELETE_ALL_VOTEITEMS,
    DELETE_VOTEITEM,
    EDIT_VOTEITEM,
    GET_VOTEITEMS_SUCCESS,
    REORDER_VOTEITEMS,
    SAVE_VOTEITEM_CONFIRM,
    SAVE_VOTEITEMS_ERROR,
    SAVE_VOTEITEMS_ONGOING,
    SAVE_VOTEITEMS_SUCCESS,
    type VotingFormAction,
} from './votingFormActionTypes.tsx'
import type { TFunction } from 'i18next'
import type { AppThunk, RootState } from '../../../../store'
import type { VoteItem, VoteItemType } from '../../../../core/models'
import { fireStoreMainInstance } from '../../../../firebase.ts'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import {
    getSelectedProjectIdSelector,
    getSelectedProjectSelector,
} from '../../core/projectSelectors'
import {
    getSavedVoteItemsSelector,
    getVoteItemsSelector,
    hasIncompleteScaleSelector,
    isFormBeingSavedSelector,
} from './votingFormSelectors'
import { newId } from '../../../../utils/stringUtils'
import {
    VOTE_TYPE_BOOLEAN,
    VOTE_TYPE_SCALE,
    VOTE_TYPE_SEPARATOR,
    VOTE_TYPE_TEXT,
} from '../../../../core/contants'
import { cleanScale, isOtherScale } from './scaleSettings'
import { filterMap } from '../../../../utils/mapUtils'
import { addNotification } from '../../../notification/notifcationActions'
import {
    getSelectedOrganizationIdSelector,
    getSelectedOrganizationSelector,
} from '../../../organization/core/organizationSelectors'

/** The project or the organization whose vote items are edited. */
const getDocumentIdSelector = (state: RootState): string | null =>
    getSelectedProjectIdSelector(state) ||
    getSelectedOrganizationIdSelector(state)

export const getVoteItems = (): AppThunk => (dispatch, getState) => {
    const state = getState()

    const selectedProjectId = getSelectedProjectIdSelector(state)
    const selectedOrganizationId = getSelectedOrganizationIdSelector(state)

    // Like the untyped code, this throws when the selected project or
    // organization is not loaded.
    const voteItems: VoteItem[] | undefined = selectedProjectId
        ? required(getSelectedProjectSelector(state)).voteItems
        : selectedOrganizationId
          ? required(getSelectedOrganizationSelector(state)).voteItems
          : []

    dispatch({
        type: GET_VOTEITEMS_SUCCESS,
        payload: voteItems,
        documentId: getDocumentIdSelector(state),
    })
}

/**
 * Throws on a missing value, where the untyped code read a property of it (or
 * gave Firestore a null id) and threw.
 */
const required = <T,>(value: T | null | undefined): T => {
    if (!value) {
        throw new TypeError('Missing value')
    }
    return value
}

/** The item as it was saved: under its old id once an edit gave it another. */
export const findSavedVoteItem = (
    savedVoteItems: VoteItem[],
    { id, oldId }: VoteItem
): VoteItem | undefined =>
    savedVoteItems.find((item) => item.id === id) ??
    savedVoteItems.find((item) => item.id === oldId)

/** Whether the votes on an item mean the same on the other. */
const canShareVotes = (a: VoteItem, b: VoteItem): boolean =>
    a.type === b.type && !isOtherScale(a.scale, b.scale)

export const onVoteItemChange =
    (voteItem: VoteItem): AppThunk =>
    (dispatch, getState) => {
        const state = getState()
        const editedId = voteItem.id
        const formVoteItem = required(
            getVoteItemsSelector(state).find(({ id }) => id === editedId)
        )
        const savedVoteItem = findSavedVoteItem(
            getSavedVoteItemsSelector(state),
            voteItem
        )

        const editedVoteItem: VoteItem = {
            ...voteItem,
        }

        if (editedVoteItem.type !== VOTE_TYPE_SCALE) {
            delete editedVoteItem.scale
        }

        if (
            savedVoteItem &&
            savedVoteItem.id !== editedId &&
            canShareVotes(editedVoteItem, savedVoteItem)
        ) {
            // As it was saved again: it gets its votes back
            editedVoteItem.id = savedVoteItem.id
            delete editedVoteItem.oldId
        } else if (
            !editedVoteItem.local &&
            !canShareVotes(editedVoteItem, formVoteItem)
        ) {
            editedVoteItem.oldId = savedVoteItem?.id ?? editedId
            editedVoteItem.id = newId()
        }

        if (editedVoteItem.type === VOTE_TYPE_SEPARATOR) {
            editedVoteItem.name = null
            editedVoteItem.languages = {}
        }

        dispatch({
            type: EDIT_VOTEITEM,
            payload: editedVoteItem,
            editedId,
        })
    }

export const onVoteItemsReorder = (
    activeId: string,
    overId: string
): VotingFormAction => ({
    type: REORDER_VOTEITEMS,
    payload: { activeId, overId },
})

export const onVoteItemDelete = (voteItem: VoteItem): VotingFormAction => ({
    type: DELETE_VOTEITEM,
    payload: voteItem,
})

export const onVoteItemSaveConfirmed = (): VotingFormAction => ({
    type: SAVE_VOTEITEM_CONFIRM,
})

export const addVoteItem = (
    optionalName: string | undefined,
    type: VoteItemType
): AppThunk<VotingFormAction> => {
    return (dispatch, getState) => {
        const voteItems = getVoteItemsSelector(getState())
        let position = 0
        if (voteItems.length > 0) {
            const lastPosition = voteItems[voteItems.length - 1].position
            if (lastPosition !== undefined && lastPosition >= 0) {
                position = lastPosition + 1
            } else {
                position = voteItems.length
            }
        }

        return dispatch({
            type: ADD_VOTEITEM,
            payload: {
                id: newId(),
                name: optionalName || '',
                position: position,
                type: type,
                local: true,
            },
        })
    }
}

// Resolves at the end of the last save, successful or not
let lastSave = Promise.resolve()

/**
 * Saves the items of the form. During a save too, if something changed since it
 * started: Firestore applies the writes in order.
 */
export const saveVoteItems =
    (hideNotification?: boolean): AppThunk<Promise<void>> =>
    (dispatch, getState) => {
        const state = getState()
        const voteItems = getVoteItemsSelector(state)
        const collectionName = getSelectedProjectIdSelector(state)
            ? 'projects'
            : 'organizations'
        const documentId = required(getDocumentIdSelector(state))

        if (isFormBeingSavedSelector(state, documentId)) {
            return lastSave
        }

        if (hasIncompleteScaleSelector(state)) {
            dispatch(
                addNotification({
                    type: 'error',
                    i18nkey: 'settingsVotingForm.scale.incomplete',
                })
            )
            return Promise.resolve()
        }

        let tempLanguages: Record<string, string> = {}
        const cleanedVoteItems: VoteItem[] = voteItems
            .filter((item) => {
                if (item.type === VOTE_TYPE_SEPARATOR) {
                    return true
                }
                return item.name
            })
            .map((voteItem) => {
                delete voteItem.local
                const item = voteItem.scale
                    ? { ...voteItem, scale: cleanScale(voteItem.scale) }
                    : voteItem

                if (!item.languages) return item

                tempLanguages = filterMap(
                    item.languages,
                    (translatedName) => translatedName
                )

                if (Object.keys(tempLanguages).length === 0) {
                    delete item.languages
                    return item
                }

                return {
                    ...item,
                    languages: tempLanguages,
                }
            })

        dispatch({
            type: SAVE_VOTEITEMS_ONGOING,
            payload: cleanedVoteItems,
            documentId,
        })

        lastSave = setDoc(
            doc(fireStoreMainInstance, collectionName, documentId),
            {
                voteItems: cleanedVoteItems,
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        )
            .then(() => {
                if (!hideNotification) {
                    dispatch(
                        addNotification({
                            type: 'success',
                            i18nkey: 'settingsVotingForm.saveSuccess',
                        })
                    )
                }

                dispatch({
                    type: SAVE_VOTEITEMS_SUCCESS,
                    payload: cleanedVoteItems,
                    documentId,
                })
            })
            .catch((error: unknown) => {
                // biome-ignore lint/suspicious/noConsole: intentional log
                console.error(error)
                dispatch({
                    type: SAVE_VOTEITEMS_ERROR,
                    payload: cleanedVoteItems,
                    documentId,
                    error,
                })

                dispatch(
                    addNotification({
                        type: 'error',
                        i18nkey: 'settingsVotingForm.saveFail',
                        message: JSON.stringify(error),
                    })
                )
            })
        return lastSave
    }

export const deleteAllVoteItems =
    (): AppThunk<Promise<void>> => async (dispatch) => {
        dispatch({
            type: DELETE_ALL_VOTEITEMS,
        })
    }

export const fillDefaultVotingForm =
    (t: TFunction, replace?: boolean): AppThunk<Promise<void>> =>
    async (dispatch) => {
        if (replace) {
            await dispatch(deleteAllVoteItems())
        }
        await dispatch(
            addVoteItem(t('defaultVotingForm.fun'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.learned'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.interesting'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.speaker'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.nclear'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.technical'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.example'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.complex'), VOTE_TYPE_BOOLEAN)
        )
        await dispatch(
            addVoteItem(t('defaultVotingForm.comment'), VOTE_TYPE_TEXT)
        )
    }
