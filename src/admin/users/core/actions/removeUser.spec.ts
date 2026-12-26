import { arrayRemove } from 'firebase/firestore'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../../../store'
import { EDIT_PROJECT_SUCCESS } from '../../../project/core/projectActionTypes'
import type { AdminProject } from '../../../project/core/projectActionTypes'
import { projectReducer } from '../../../project/core/projectReducer'
import { removeUser } from './usersActions'

const { setDoc } = vi.hoisted(() => ({ setDoc: vi.fn() }))

vi.mock('../../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('firebase/firestore', async (importOriginal) => ({
    ...(await importOriginal<typeof import('firebase/firestore')>()),
    doc: vi.fn(),
    setDoc,
}))
vi.mock('../../../notification/notifcationActions', () => ({
    addNotification: () => ({ type: 'notification' }),
}))
vi.mock('../../../project/utils/storage/deleteImageIfPossible', () => ({
    deleteOldFilesIfNewValueDiffer: () => ({ type: 'deleteOldFiles' }),
}))
vi.mock('../../../project/settings/votingForm/votingFormActions.tsx', () => ({
    getVoteItems: () => ({ type: 'getVoteItems' }),
}))
vi.mock('../../../project/settings/votingForm/votingFormSelectors', () => ({
    getSortedVoteItemsSelector: () => [],
}))
vi.mock(
    '../../../organization/core/organizationSelectors',
    async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getSelectedOrganizationIdSelector: () => null,
    })
)

type Thunk = (dispatch: AppDispatch, getState: () => RootState) => unknown

const createStore = () => {
    let adminProject = {
        ...projectReducer(undefined, { type: 'init' } as never),
        selectedProjectId: 'event',
        data: {
            projects: [
                {
                    id: 'event',
                    owner: 'alice',
                    members: ['alice', 'bob', 'carol'],
                } as unknown as AdminProject,
            ],
        },
    }
    const getState = () => ({ admin: { adminProject } }) as unknown as RootState
    const dispatch = ((action: unknown) => {
        if (typeof action === 'function') {
            return (action as Thunk)(dispatch, getState)
        }
        if ((action as { type: string }).type === EDIT_PROJECT_SUCCESS) {
            adminProject = projectReducer(
                adminProject,
                action as never
            ) as typeof adminProject
        }
        return action
    }) as AppDispatch
    return { dispatch, members: () => adminProject.data.projects[0].members }
}

describe('removeUser from an event', () => {
    beforeEach(() => {
        setDoc.mockReset().mockResolvedValue(undefined)
    })

    it('only removes this member in the database', async () => {
        await createStore().dispatch(removeUser('bob', ''))

        expect(setDoc.mock.lastCall?.[1]).toEqual({
            members: arrayRemove('bob'),
        })
    })

    it('keeps both removals when the second starts before the first ends', async () => {
        const { dispatch, members } = createStore()
        await Promise.all([
            dispatch(removeUser('bob', '')),
            dispatch(removeUser('carol', '')),
        ])

        expect(members()).toEqual(['alice'])
    })

    it('keeps the member in the list when the removal fails', async () => {
        setDoc.mockRejectedValue(new Error('permission-denied'))
        const { dispatch, members } = createStore()
        await dispatch(removeUser('bob', ''))

        expect(members()).toEqual(['alice', 'bob', 'carol'])
    })
})
