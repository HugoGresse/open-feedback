import { describe, expect, it } from 'vitest'
import { votingFormReducer, type VotingFormState } from './votingFormReducer'
import {
    ADD_VOTEITEM,
    DELETE_VOTEITEM,
    EDIT_VOTEITEM,
    GET_VOTEITEMS_SUCCESS,
    SAVE_VOTEITEMS_ERROR,
    SAVE_VOTEITEMS_ONGOING,
    SAVE_VOTEITEMS_SUCCESS,
    type VotingFormAction,
} from './votingFormActionTypes'
import {
    SELECT_PROJECT,
    type SelectProjectAction,
} from '../../core/projectActionTypes'
import type { VoteItem } from '../../../../core/models'

const item = (id: string, overrides: Partial<VoteItem> = {}): VoteItem => ({
    id,
    name: `name ${id}`,
    type: 'boolean',
    position: 0,
    ...overrides,
})

const selectProject: SelectProjectAction = {
    type: SELECT_PROJECT,
    payload: 'p1',
}

const reduce = (
    state: VotingFormState,
    ...actions: (VotingFormAction | SelectProjectAction)[]
): VotingFormState => actions.reduce(votingFormReducer, state)

const load = (...voteItems: VoteItem[]): VotingFormAction => ({
    type: GET_VOTEITEMS_SUCCESS,
    payload: voteItems,
})
const saved = (...voteItems: VoteItem[]): VotingFormAction => ({
    type: SAVE_VOTEITEMS_SUCCESS,
    payload: voteItems,
})
const saving: VotingFormAction = { type: SAVE_VOTEITEMS_ONGOING }

const a = item('a')
const b = item('b')

// The form with these items, and a save of them running
const formSaving = (...voteItems: VoteItem[]): VotingFormState =>
    reduce(
        votingFormReducer(undefined, selectProject),
        load(...voteItems),
        saving
    )

describe('votingFormReducer, end of a save', () => {
    it('takes the saved items when nothing changed meanwhile', () => {
        const unnamed = item('c', { name: '', local: true })
        const withEmptyLanguage = item('b', { languages: { fr: '' } })

        const state = reduce(
            formSaving(a, withEmptyLanguage, unnamed),
            saved(a, b)
        )

        expect(state.voteItems).toEqual([a, b])
        expect(state.ongoingSave).toBe(false)
    })

    it('keeps what was typed, added and deleted meanwhile', () => {
        const c = item('c')
        const unnamed = item('d', { name: '', local: true })
        const added = item('e', { name: '', local: true })
        const edited = item('a', { name: 'typed while saving' })
        const named = { ...unnamed, name: 'named while saving' }

        const state = reduce(
            formSaving(a, b, c, unnamed),
            { type: EDIT_VOTEITEM, payload: edited },
            { type: EDIT_VOTEITEM, payload: named },
            { type: DELETE_VOTEITEM, payload: b },
            { type: ADD_VOTEITEM, payload: added },
            saved(a, b, c)
        )

        expect(state.voteItems).toEqual([edited, c, named, added])
    })

    it('still drops the unnamed items that did not change', () => {
        const unnamed = item('c', { name: '', local: true })
        const edited = item('a', { name: 'typed while saving' })

        const state = reduce(
            formSaving(a, unnamed),
            { type: EDIT_VOTEITEM, payload: edited },
            saved(a)
        )

        expect(state.voteItems).toEqual([edited])
    })

    it('keeps the saved items when the form was opened again meanwhile', () => {
        const editedBeforeSave = item('a', { name: 'typed before saving' })
        const addedBeforeSave = item('c')
        const addedAfterLoad = item('d')
        const reopened = reduce(
            formSaving(editedBeforeSave, b, addedBeforeSave),
            // The project is not updated until the end of the save
            load(a, b)
        )
        const end = saved(editedBeforeSave, b, addedBeforeSave)

        expect(reduce(reopened, end).voteItems).toEqual([
            editedBeforeSave,
            b,
            addedBeforeSave,
        ])
        expect(
            reduce(
                reopened,
                { type: ADD_VOTEITEM, payload: addedAfterLoad },
                end
            ).voteItems
        ).toEqual([editedBeforeSave, b, addedAfterLoad, addedBeforeSave])
    })

    it('ignores the save of the previous project', () => {
        const other = item('other')

        const state = reduce(
            formSaving(a, b),
            selectProject,
            load(other),
            saved(a, b)
        )

        expect(state.voteItems).toEqual([other])
    })

    it('keeps the form as it is when the save failed', () => {
        const edited = item('a', { name: 'typed while saving' })

        const failed = reduce(
            formSaving(a, b),
            { type: EDIT_VOTEITEM, payload: edited },
            { type: SAVE_VOTEITEMS_ERROR, payload: 'offline' }
        )
        expect(failed.voteItems).toEqual([edited, b])

        // The next save starts from there
        expect(reduce(failed, saving, saved(edited, b)).voteItems).toEqual([
            edited,
            b,
        ])
    })
})
