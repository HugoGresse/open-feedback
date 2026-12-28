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
import {
    SELECT_PROJECT,
    type SelectProjectAction,
} from '../../core/projectActionTypes'
import type { VoteItem } from '../../../../core/models'

interface OngoingSave {
    /** What is being saved. */
    savedItems: VoteItem[]
    /**
     * The items of the form when the save started: what differs from them at
     * its end is an edit to keep.
     */
    formItems: VoteItem[]
}

export interface VotingFormState {
    voteItems: VoteItem[]
    /** The items as they were last loaded or saved, before any edit. */
    loadedItems: VoteItem[]
    /** The project or the organization the items belong to. */
    documentId: string | null
    ongoingSave: OngoingSave | null
    shouldConfirmSave: boolean
}

const initState: VotingFormState = {
    voteItems: [],
    loadedItems: [],
    documentId: null,
    ongoingSave: null,
    shouldConfirmSave: false,
}

/**
 * The items of the form once a save is done: the saved ones, except what was
 * edited, added or deleted since the save started. An edit always makes a new
 * object, so an item that is still the same object did not change.
 */
const mergeSavedVoteItems = (
    voteItems: VoteItem[],
    { savedItems, formItems }: OngoingSave
): VoteItem[] => {
    if (voteItems === formItems) {
        return savedItems
    }

    const savedById = new Map(savedItems.map((item) => [item.id, item]))
    const unchangedItems = new Set(formItems)
    const formIds = new Set(formItems.map((item) => item.id))

    return [
        ...voteItems.flatMap((item) => {
            if (!unchangedItems.has(item)) {
                return [item]
            }
            // Not saved: it had no name
            return savedById.get(item.id) ?? []
        }),
        // The form was loaded again without the items this save adds
        ...savedItems.filter((item) => !formIds.has(item.id)),
    ]
}

/** Whether a saved item is not in the form any more: its votes would be lost. */
const isMissingItem = (
    voteItems: VoteItem[],
    loadedItems: VoteItem[]
): boolean => {
    const ids = new Set(voteItems.map(({ id }) => id))
    return loadedItems.some(({ id }) => !ids.has(id))
}

export const votingFormReducer = (
    state: VotingFormState = initState,
    action: VotingFormAction | SelectProjectAction
): VotingFormState => {
    switch (action.type) {
        case SELECT_PROJECT:
            // called on project switch
            return initState
        case GET_VOTEITEMS_SUCCESS: {
            const { documentId } = action
            const loadedItems = action.payload || []
            if (documentId !== state.documentId) {
                return {
                    ...initState,
                    documentId,
                    loadedItems,
                    voteItems: loadedItems,
                }
            }
            if (state.ongoingSave) {
                // The payload is older than what is being saved
                const { savedItems } = state.ongoingSave
                return {
                    ...state,
                    voteItems: savedItems,
                    ongoingSave: { savedItems, formItems: savedItems },
                }
            }
            return {
                ...state,
                loadedItems,
                voteItems: loadedItems,
                shouldConfirmSave: false,
            }
        }
        case EDIT_VOTEITEM: {
            const { payload, editedId } = action
            const voteItems = state.voteItems.map((item) =>
                item.id === editedId ? payload : item
            )
            return {
                ...state,
                voteItems,
                // Another id: the item lost its votes, or got them back
                shouldConfirmSave:
                    payload.id === editedId
                        ? state.shouldConfirmSave
                        : isMissingItem(voteItems, state.loadedItems),
            }
        }

        case REORDER_VOTEITEMS: {
            const { activeId, overId } = action.payload
            const voteItems = [...state.voteItems]

            const activeIndex = voteItems.findIndex(
                (item) => item.id === activeId
            )
            const overIndex = voteItems.findIndex((item) => item.id === overId)

            if (
                activeIndex !== -1 &&
                overIndex !== -1 &&
                activeIndex !== overIndex
            ) {
                // Move the item from activeIndex to overIndex
                const [movedItem] = voteItems.splice(activeIndex, 1)
                voteItems.splice(overIndex, 0, movedItem)

                // Update positions based on new order
                const reorderedItems = voteItems.map((item, index) => ({
                    ...item,
                    position: index,
                }))

                return {
                    ...state,
                    voteItems: reorderedItems,
                }
            }

            return state
        }
        case DELETE_VOTEITEM: {
            const { payload } = action
            const indexToRemove = state.voteItems.findIndex(
                (item) => item.id === payload.id
            )
            const voteItems = [
                ...state.voteItems.slice(0, indexToRemove),
                ...state.voteItems.slice(indexToRemove + 1),
            ]

            return {
                ...state,
                voteItems: voteItems,
                shouldConfirmSave: state.shouldConfirmSave
                    ? true
                    : !payload.local,
            }
        }
        case DELETE_ALL_VOTEITEMS: {
            return {
                ...state,
                voteItems: [],
            }
        }
        case ADD_VOTEITEM: {
            return {
                ...state,
                voteItems: [...state.voteItems, action.payload],
            }
        }
        case SAVE_VOTEITEM_CONFIRM:
            return {
                ...state,
                shouldConfirmSave: false,
            }
        case SAVE_VOTEITEMS_SUCCESS: {
            const { payload, documentId } = action
            const { ongoingSave } = state
            if (
                documentId !== state.documentId ||
                (ongoingSave && ongoingSave.savedItems !== payload)
            ) {
                // The form moved on, to another project or organization, or to a
                // newer save
                return state
            }
            return {
                ...state,
                ongoingSave: null,
                loadedItems: payload,
                voteItems: mergeSavedVoteItems(
                    state.voteItems,
                    // No ongoing save: the project was left, then loaded again
                    ongoingSave ?? {
                        savedItems: payload,
                        formItems: state.loadedItems,
                    }
                ),
            }
        }
        case SAVE_VOTEITEMS_ERROR:
            if (state.ongoingSave?.savedItems !== action.payload) {
                return state
            }
            return {
                ...state,
                ongoingSave: null,
            }
        case SAVE_VOTEITEMS_ONGOING:
            return {
                ...state,
                documentId: action.documentId,
                ongoingSave: {
                    savedItems: action.payload,
                    formItems: state.voteItems,
                },
            }
        default:
            return state
    }
}
