import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveVoteItems } from './votingFormActions'
import { votingFormReducer, type VotingFormState } from './votingFormReducer'
import {
    ADD_VOTEITEM,
    GET_VOTEITEMS_SUCCESS,
    type VotingFormAction,
} from './votingFormActionTypes'
import type { AppDispatch, RootState } from '../../../../store'
import type { VoteItem } from '../../../../core/models'

const setDoc = vi.hoisted(() => vi.fn())

vi.mock('../../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('firebase/firestore', () => ({
    doc: (_firestore: unknown, collection: string, id: string) =>
        `${collection}/${id}`,
    serverTimestamp: () => 'now',
    setDoc,
}))

const item = (id: string): VoteItem => ({ id, name: id, type: 'boolean' })

// The voting form of the project p1, with the items a and b
const openForm = () => {
    let votingForm: VotingFormState = votingFormReducer(undefined, {
        type: GET_VOTEITEMS_SUCCESS,
        payload: [item('a'), item('b')],
        documentId: 'p1',
    })
    // Only what saveVoteItems reads
    const getState = () =>
        ({
            admin: {
                adminVotingForm: votingForm,
                adminProject: { selectedProjectId: 'p1' },
                adminOrganization: { selectedOrganizationId: null },
            },
        }) as unknown as RootState
    const dispatch = (action: VotingFormAction) => {
        votingForm = votingFormReducer(votingForm, action)
    }
    return {
        dispatch,
        getIds: () => votingForm.voteItems.map(({ id }) => id),
        save: () =>
            saveVoteItems(true)(
                dispatch as unknown as AppDispatch,
                getState,
                undefined
            ),
    }
}

const getWrittenIds = () =>
    setDoc.mock.calls.map(([path, { voteItems }]) => [
        path,
        voteItems.map(({ id }: VoteItem) => id),
    ])

beforeEach(() => {
    setDoc.mockReset()
})

describe('saveVoteItems, during a save', () => {
    it('saves what changed since then', async () => {
        const acknowledgements: (() => void)[] = []
        setDoc.mockImplementation(
            () => new Promise<void>((resolve) => acknowledgements.push(resolve))
        )
        const form = openForm()

        const saves = [form.save()]
        form.dispatch({ type: ADD_VOTEITEM, payload: item('c') })
        saves.push(form.save())
        for (const acknowledge of acknowledgements) {
            acknowledge()
        }
        await Promise.all(saves)

        expect(getWrittenIds()).toEqual([
            ['projects/p1', ['a', 'b']],
            ['projects/p1', ['a', 'b', 'c']],
        ])
        expect(form.getIds()).toEqual(['a', 'b', 'c'])
    })

    it('does not save the same items again', async () => {
        setDoc.mockResolvedValue(undefined)
        const form = openForm()

        await Promise.all([form.save(), form.save()])
        expect(setDoc).toHaveBeenCalledTimes(1)

        await form.save()
        expect(setDoc).toHaveBeenCalledTimes(2)
    })
})
