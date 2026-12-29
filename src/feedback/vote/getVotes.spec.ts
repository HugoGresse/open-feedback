import { beforeEach, expect, test, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../store'
import { getVotes } from './voteActions'
import { GET_USER_VOTES_ERROR, GET_USER_VOTES_SUCCESS } from './voteActionTypes'

const getDocs = vi.hoisted(() => vi.fn())

vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
    getDocs,
}))
vi.mock('../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('../utils/track', () => ({ trackVote: vi.fn(), trackUnvote: vi.fn() }))

// Read once the test had time to sign out
beforeEach(() => {
    getDocs.mockResolvedValue([{ id: 'v1', data: () => ({ userId: 'u1' }) }])
})

const loadVotes = async (userAfterLoad: { uid: string } | null) => {
    let user: { uid: string } | null = { uid: 'u1' }
    const dispatch = vi.fn() as unknown as AppDispatch
    const getState = () =>
        ({
            auth: { user },
            project: { project: { id: 'p1' } },
        }) as unknown as RootState
    getVotes()(dispatch, getState, undefined)
    user = userAfterLoad
    await new Promise((resolve) => setTimeout(resolve))
    return dispatch
}

test('loads the votes of the user', async () => {
    expect(await loadVotes({ uid: 'u1' })).toHaveBeenCalledWith({
        type: GET_USER_VOTES_SUCCESS,
        payload: { v1: { id: 'v1', userId: 'u1' } },
    })
})

test.each([null, { uid: 'u2' }])(
    'leaves out the votes loaded for a former user, now %j',
    async (user) => {
        expect(await loadVotes(user)).not.toHaveBeenCalled()
    }
)

test('reports a failed load, unless it was for a former user', async () => {
    getDocs.mockRejectedValue('refused')

    expect(await loadVotes({ uid: 'u1' })).toHaveBeenCalledWith({
        type: GET_USER_VOTES_ERROR,
        payload: 'refused',
    })
    expect(await loadVotes(null)).not.toHaveBeenCalled()
})
