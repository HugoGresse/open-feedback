import { expect, it } from 'vitest'
import { INIT_PROJECTAPI, SELECT_PROJECT } from './projectActionTypes'
import { projectReducer } from './projectReducer'

it('waits for the API of the project just selected', () => {
    const initialized = projectReducer(undefined, { type: INIT_PROJECTAPI })
    expect(initialized.projectApiInit).toBe(true)

    expect(
        projectReducer(initialized, { type: SELECT_PROJECT, payload: 'p2' })
    ).toMatchObject({ selectedProjectId: 'p2', projectApiInit: false })
})
