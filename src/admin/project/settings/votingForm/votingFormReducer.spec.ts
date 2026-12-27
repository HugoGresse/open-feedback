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

const selectProject = (id: string): SelectProjectAction => ({
    type: SELECT_PROJECT,
    payload: id,
})
const load = (documentId: string, ...voteItems: VoteItem[]) =>
    ({
        type: GET_VOTEITEMS_SUCCESS,
        payload: voteItems,
        documentId,
    }) satisfies VotingFormAction
const edit = (payload: VoteItem): VotingFormAction => ({
    type: EDIT_VOTEITEM,
    payload,
    editedId: payload.id,
})
const add = (payload: VoteItem): VotingFormAction => ({
    type: ADD_VOTEITEM,
    payload,
})

// The actions of a save of these items
const save = (documentId: string, ...payload: VoteItem[]) =>
    ({
        start: { type: SAVE_VOTEITEMS_ONGOING, payload, documentId },
        success: { type: SAVE_VOTEITEMS_SUCCESS, payload, documentId },
        error: {
            type: SAVE_VOTEITEMS_ERROR,
            payload,
            documentId,
            error: 'offline',
        },
    }) satisfies Record<string, VotingFormAction>

const run = (
    ...actions: (VotingFormAction | SelectProjectAction)[]
): VotingFormState =>
    actions.reduce<VotingFormState>(
        votingFormReducer,
        votingFormReducer(undefined, selectProject('p1'))
    )

const a = item('a', { position: 0 })
const b = item('b', { position: 1 })

describe('votingFormReducer, end of a save', () => {
    it('takes the saved items when nothing changed meanwhile', () => {
        const unnamed = item('c', { name: '', local: true })
        const withEmptyLanguage = item('b', { languages: { fr: '' } })
        const { start, success } = save('p1', a, b)

        const state = run(
            load('p1', a, withEmptyLanguage, unnamed),
            start,
            success
        )

        expect(state.voteItems).toEqual([a, b])
        expect(state.ongoingSave).toBeNull()
    })

    it('keeps what was typed, added and deleted meanwhile', () => {
        const c = item('c')
        const unnamed = item('d', { name: '', local: true })
        const added = item('e', { name: '', local: true })
        const edited = { ...a, name: 'typed while saving' }
        const named = { ...unnamed, name: 'named while saving' }
        const { start, success } = save('p1', a, b, c)

        const state = run(
            load('p1', a, b, c, unnamed),
            start,
            edit(edited),
            edit(named),
            { type: DELETE_VOTEITEM, payload: b },
            add(added),
            success
        )

        expect(state.voteItems).toEqual([edited, c, named, added])
    })

    it('still drops the unnamed items that did not change', () => {
        const unnamed = item('c', { name: '', local: true })
        const edited = { ...a, name: 'typed while saving' }
        const { start, success } = save('p1', a)

        const state = run(load('p1', a, unnamed), start, edit(edited), success)

        expect(state.voteItems).toEqual([edited])
    })

    it('shows what is being saved when the form is opened again meanwhile', () => {
        const edited = { ...a, name: 'typed before saving' }
        const added = item('c', { position: 2 })
        const { start, success } = save('p1', edited, b, added)

        // The project is not updated until the end of the save
        const reopened = run(
            load('p1', edited, b, added),
            start,
            load('p1', a, b)
        )
        expect(reopened.voteItems).toEqual([edited, b, added])

        const editedAgain = { ...b, name: 'typed after opening again' }
        const end = [edit(editedAgain), success].reduce(
            votingFormReducer,
            reopened
        )
        expect(end.voteItems).toEqual([edited, editedAgain, added])
    })

    it('waits for the last save when another one started meanwhile', () => {
        const edited = { ...a, name: 'typed while saving' }
        const editedAgain = { ...a, name: 'typed while saving again' }
        const first = save('p1', a, b)
        const second = save('p1', edited, b)

        for (const firstEnd of [first.success, first.error]) {
            const state = run(
                load('p1', a, b),
                first.start,
                edit(edited),
                second.start,
                firstEnd,
                edit(editedAgain)
            )
            expect(state.ongoingSave).not.toBeNull()
            expect(state.voteItems).toEqual([editedAgain, b])

            const end = votingFormReducer(state, second.success)
            expect(end.ongoingSave).toBeNull()
            expect(end.voteItems).toEqual([editedAgain, b])
        }
    })

    it('ignores the save of another project', () => {
        const other = item('other')
        const first = save('p1', a, b)
        const second = save('p2', other)
        const beforeFirstEnd = [
            load('p1', a, b),
            first.start,
            selectProject('p2'),
            load('p2', other),
        ]

        expect(run(...beforeFirstEnd, first.success).voteItems).toEqual([other])

        const bothSaving = run(...beforeFirstEnd, second.start, first.success)
        expect(bothSaving.voteItems).toEqual([other])
        expect(bothSaving.ongoingSave).not.toBeNull()
    })

    it('ignores the save of another organization, not selected as a project', () => {
        const other = item('other')
        const first = save('org1', a, b)

        const state = run(
            load('org1', a, b),
            first.start,
            load('org2', other),
            first.success
        )

        expect(state.voteItems).toEqual([other])
        expect(state.ongoingSave).toBeNull()
    })

    it('takes the save of a project left then selected again meanwhile', () => {
        const edited = { ...a, name: 'typed before saving' }
        const { start, success } = save('p1', edited, b)

        const state = run(
            load('p1', edited, b),
            start,
            selectProject('p2'),
            selectProject('p1'),
            load('p1', a, b),
            success
        )

        expect(state.voteItems).toEqual([edited, b])
    })

    it('keeps what was typed after leaving and coming back during a save', () => {
        const saved = { ...a, name: 'typed before saving' }
        const addedBeforeSaving = item('c', { position: 2 })
        const addedAfterComingBack = item('d', { position: 3 })
        const edited = { ...b, name: 'typed after coming back' }
        const { start, success } = save('p1', saved, b, addedBeforeSaving)

        const state = run(
            load('p1', saved, b, addedBeforeSaving),
            start,
            selectProject('p2'),
            selectProject('p1'),
            // Read before the end of the save: without its changes
            load('p1', a, b),
            edit(edited),
            add(addedAfterComingBack),
            success
        )

        expect(state.voteItems).toHaveLength(4)
        expect(state.voteItems).toEqual(
            expect.arrayContaining([
                saved,
                edited,
                addedBeforeSaving,
                addedAfterComingBack,
            ])
        )
    })

    it('keeps the form as it is when the save failed', () => {
        const edited = { ...a, name: 'typed while saving' }
        const { start, error } = save('p1', a, b)

        const state = run(load('p1', a, b), start, edit(edited), error)

        expect(state.voteItems).toEqual([edited, b])
        expect(state.ongoingSave).toBeNull()
    })
})
