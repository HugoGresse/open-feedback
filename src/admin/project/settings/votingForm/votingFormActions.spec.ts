import { beforeEach, describe, expect, it, vi } from 'vitest'
import { onVoteItemChange, saveVoteItems } from './votingFormActions'
import { votingFormReducer, type VotingFormState } from './votingFormReducer'
import {
    ADD_VOTEITEM,
    DELETE_VOTEITEM,
    GET_VOTEITEMS_SUCCESS,
    type VotingFormAction,
} from './votingFormActionTypes'
import type { AppDispatch, RootState } from '../../../../store'
import type { VoteItem } from '../../../../core/models'
import type { ScaleSettings } from '../../../../../functions/src/helpers/scaleVotes'

const setDoc = vi.hoisted(() => vi.fn())

vi.mock('../../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('firebase/firestore', () => ({
    doc: (_firestore: unknown, collection: string, id: string) =>
        `${collection}/${id}`,
    serverTimestamp: () => 'now',
    setDoc,
}))

const item = (id: string): VoteItem => ({ id, name: id, type: 'boolean' })

// The voting form of the project p1, which has these items
const openForm = (savedItems = [item('a'), item('b')]) => {
    let votingForm: VotingFormState = votingFormReducer(undefined, {
        type: GET_VOTEITEMS_SUCCESS,
        payload: savedItems,
        documentId: 'p1',
    })
    // Only what the actions read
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
        change: (item: VoteItem) =>
            onVoteItemChange(item)(
                dispatch as unknown as AppDispatch,
                getState,
                undefined
            ),
        getItems: () => votingForm.voteItems,
        shouldConfirm: () => votingForm.shouldConfirmSave,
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

describe('a scale', () => {
    const scaleItem: VoteItem = {
        id: 'a',
        name: 'Pace',
        type: 'scale',
        scale: { best: 'middle', labels: ['Slow ', 'Right', 'Fast'] },
    }
    const fiveSteps: ScaleSettings = {
        best: 'middle',
        labels: ['1', '2', '3', '4', '5'],
    }
    const openScaleForm = (changes: Partial<VoteItem> = {}) =>
        openForm([{ ...scaleItem, ...changes }])

    it('keeps its votes when only its texts or its look change', () => {
        const form = openScaleForm()
        form.change({
            ...scaleItem,
            scale: {
                best: 'middle',
                labels: ['Too slow', 'Right', 'Fast'],
                showLabels: true,
            },
        })
        expect(form.getIds()).toEqual(['a'])
        expect(form.shouldConfirm()).toBe(false)
    })

    it('is a new item, to confirm, with other steps', () => {
        const form = openScaleForm()
        form.change({ ...scaleItem, scale: fiveSteps })
        expect(form.getIds()).not.toEqual(['a'])
        expect(form.shouldConfirm()).toBe(true)
    })

    it('gets its votes back when it is put back as it was saved', () => {
        const form = openScaleForm()
        const change = (changes: Partial<VoteItem>) =>
            form.change({ ...form.getItems()[0], ...changes })

        change({ scale: fiveSteps })
        change({ scale: { ...fiveSteps, best: 'high' } })
        change({ type: 'boolean' })
        expect(form.getIds()).not.toEqual(['a'])

        change({ type: 'scale', scale: { ...scaleItem.scale!, best: 'high' } })
        expect(form.getIds()).not.toEqual(['a'])
        expect(form.shouldConfirm()).toBe(true)
        change({ scale: scaleItem.scale })
        expect(form.getItems()).toEqual([scaleItem])
        expect(form.shouldConfirm()).toBe(false)
    })

    it('gets the votes back that it had since its last save', async () => {
        setDoc.mockResolvedValue(undefined)
        const form = openScaleForm()
        const change = (scale: ScaleSettings) =>
            form.change({ ...form.getItems()[0], scale })

        change(fiveSteps)
        await form.save()
        const savedIds = form.getIds()
        change({ ...fiveSteps, best: 'high' })
        expect(form.getIds()).not.toEqual(savedIds)
        change(fiveSteps)
        expect(form.getIds()).toEqual(savedIds)
    })

    it('is still to confirm with another item deleted', () => {
        const form = openForm([scaleItem, item('b')])
        form.dispatch({ type: DELETE_VOTEITEM, payload: item('b') })
        form.change({ ...scaleItem, scale: fiveSteps })
        form.change({ ...form.getItems()[0], scale: scaleItem.scale })
        expect(form.getIds()).toEqual(['a'])
        expect(form.shouldConfirm()).toBe(true)
    })

    it('is not a local item any more once its first save started', () => {
        setDoc.mockReturnValue(new Promise(() => {}))
        const form = openScaleForm({ local: true })
        form.change({ ...form.getItems()[0], scale: fiveSteps })
        expect(form.getIds()).toEqual(['a'])

        form.save()
        form.change({ ...form.getItems()[0], scale: scaleItem.scale })
        expect(form.getIds()).not.toEqual(['a'])
    })

    it('loses its settings with another type', () => {
        const form = openScaleForm()
        form.change({ ...scaleItem, type: 'boolean' })
        expect(form.getItems()[0]).not.toHaveProperty('scale')
    })

    it('is saved with clean labels', async () => {
        setDoc.mockResolvedValue(undefined)
        await openScaleForm().save()
        expect(setDoc.mock.calls[0][1].voteItems[0].scale.labels).toEqual([
            'Slow',
            'Right',
            'Fast',
        ])
    })

    it.each<[string, Partial<VoteItem>]>([
        ['a name', { name: ' ' }],
        [
            'the text of a step',
            { scale: { best: 'middle', labels: ['Slow', '', 'Fast'] } },
        ],
    ])('is not saved without %s', async (_, changes) => {
        const form = openScaleForm(changes)
        await form.save()
        expect(setDoc).not.toHaveBeenCalled()
        expect(form.getItems()).toHaveLength(1)
    })
})
