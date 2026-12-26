import { arrayRemove } from 'firebase/firestore'
import { expect, it, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../../../store'
import { removeUser } from './usersActions'

const { editProject, getProject } = vi.hoisted(() => ({
    editProject: vi.fn(() => Promise.resolve()),
    getProject: vi.fn(() => 'getProject'),
}))

vi.mock('../../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('../../../project/core/actions/editProject', () => ({ editProject }))
vi.mock('../../../project/core/actions/getProject', () => ({ getProject }))
vi.mock('../../../project/core/projectSelectors', () => ({
    getSelectedProjectIdSelector: () => 'event',
}))
vi.mock('../../../organization/core/organizationSelectors', () => ({
    getSelectedOrganizationIdSelector: () => null,
}))

it('removes only this member, then reads the members left', async () => {
    const dispatch = vi.fn((action: unknown) => action)

    await removeUser('bob', '')(
        dispatch as unknown as AppDispatch,
        () => ({}) as RootState,
        undefined
    )

    expect(editProject).toHaveBeenCalledWith({ members: arrayRemove('bob') })
    expect(dispatch).toHaveBeenLastCalledWith('getProject')
    expect(getProject).toHaveBeenCalledWith('event')
})
