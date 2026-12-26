import { expect, it } from 'vitest'
import {
    type AdminProject,
    GET_PROJECTS_SUCCESS,
    INIT_PROJECTAPI,
    SELECT_PROJECT,
} from './projectActionTypes'
import { projectReducer } from './projectReducer'
import { SAVE_VOTEITEMS_SUCCESS } from '../settings/votingForm/votingFormActionTypes'

it('waits for the API of the project just selected', () => {
    const initialized = projectReducer(undefined, { type: INIT_PROJECTAPI })
    expect(initialized.projectApiInit).toBe(true)

    expect(
        projectReducer(initialized, { type: SELECT_PROJECT, payload: 'p2' })
    ).toMatchObject({ selectedProjectId: 'p2', projectApiInit: false })
})

it('stores the saved vote items in their project, not in the selected one', () => {
    const p1 = { id: 'p1' } as AdminProject
    const p2 = { id: 'p2' } as AdminProject
    const loaded = projectReducer(undefined, {
        type: GET_PROJECTS_SUCCESS,
        payload: [p1, p2],
    })
    const selected = projectReducer(loaded, {
        type: SELECT_PROJECT,
        payload: 'p2',
    })

    expect(
        projectReducer(selected, {
            type: SAVE_VOTEITEMS_SUCCESS,
            payload: [],
            documentId: 'p1',
        }).data.projects
    ).toEqual([{ ...p1, voteItems: [] }, p2])
})
