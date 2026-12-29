import type { TFunction } from 'i18next'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { ScaleValue } from '../../../functions/src/helpers/scaleVotes'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_TYPE_SCALE,
} from '../../core/contants'
import type { FirestoreDate, Vote, VoteItem } from '../../core/models'
import type { AppDispatch, RootState } from '../../store'
import { type ProjectState, projectReducer } from '../project/projectReducer'
import { voteOnScale } from './scaleVoteActions'
import { type VoteState, voteReducer } from './voteReducer'

interface Write {
    data: Vote
    options?: { merge?: boolean }
    succeed: () => void
    fail: (error: Error) => void
}
const writes = vi.hoisted((): Write[] => [])
const firestoreGet = vi.hoisted(() => vi.fn())

vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    doc: () => ({ id: 'v1' }),
    getDoc: firestoreGet,
    setDoc: (_ref: unknown, data: Vote, options?: Write['options']) =>
        new Promise<void>((succeed, fail) => {
            writes.push({ data, options, succeed, fail })
        }),
    serverTimestamp: () => 'serverTimestamp',
    Timestamp: Object.assign(class {}, { now: () => 'now' }),
}))
vi.mock('../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('./actions/isVoteAllowed', () => ({ isVoteAllowed: () => true }))
vi.mock('../auth/authSelectors', () => ({
    getUserSelector: () => ({ uid: 'u1' }),
}))
vi.mock('../utils/track', () => ({ trackVote: vi.fn(), trackUnvote: vi.fn() }))

const pace: VoteItem = {
    id: 'pace',
    type: VOTE_TYPE_SCALE,
    name: 'Pace',
    scale: { best: 'middle', labels: ['Slow', 'Right', 'Fast'] },
}
const date = {} as FirestoreDate
const savedVote = (fields: Partial<Vote> = {}): Vote => ({
    id: 'v1',
    projectId: 'p1',
    talkId: 't1',
    voteItemId: 'pace',
    userId: 'u1',
    status: VOTE_STATUS_ACTIVE,
    value: 2,
    createdAt: date,
    updatedAt: date,
    ...fields,
})

/** A page with the given votes of the user, and these results. */
const openPage = (
    userVotes: Vote[] = [],
    counts: Record<string, number> = {}
) => {
    let votes = voteReducer(
        {
            currentUserVotes: Object.fromEntries(
                userVotes.map((vote) => [vote.id, vote])
            ),
        } as unknown as VoteState,
        { type: 'vote/delete/postError' }
    )
    let project = projectReducer(
        {
            project: { id: 'p1', name: 'Project' },
        } as unknown as ProjectState,
        {
            type: 'project/getVoteResult/success',
            payload: { id: 't1', pace: counts } as never,
        }
    )
    const getState = () => ({ votes, project }) as unknown as RootState
    const dispatch = ((action: never) => {
        votes = voteReducer(votes, action)
        project = projectReducer(project, action)
    }) as unknown as AppDispatch

    return {
        answer: (value: ScaleValue | null) =>
            voteOnScale(
                't1',
                pace,
                value,
                ((key: string) => key) as TFunction
            )(dispatch, getState, undefined),
        getVote: () => votes.currentUserVotes.v1,
        getError: () => votes.errorVotePost,
        getCounts: () => project.talkVotes?.t1.pace,
        /** An event with live votes loads the results again. */
        loadCounts: (newCounts: Record<string, number>) => {
            dispatch({
                type: 'project/getVoteResult/success',
                payload: { id: 't1', pace: newCounts } as never,
            })
        },
    }
}

const waitForReducers = () => new Promise((resolve) => setTimeout(resolve))

describe('voteOnScale', () => {
    beforeEach(() => {
        writes.length = 0
        firestoreGet.mockReset()
        firestoreGet.mockResolvedValue({ exists: () => false })
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    // The module remembers the votes being written
    afterEach(async () => {
        for (const write of writes) {
            write.succeed()
        }
        await waitForReducers()
    })

    test('saves an answer, and shows it before it is written', async () => {
        const page = openPage([], { 1: 4 })
        page.answer(3)

        expect(page.getVote()).toMatchObject({ value: 3, pending: true })
        expect(page.getCounts()).toEqual({ 1: 4, 3: 1 })
        expect(writes[0].data).toEqual({
            ...savedVote({ value: 3 }),
            createdAt: 'serverTimestamp',
            updatedAt: 'serverTimestamp',
        })

        writes[0].succeed()
        await waitForReducers()
        expect(page.getVote().pending).toBe(false)
    })

    test('moves the vote to the new answer, in the same document', () => {
        const page = openPage([savedVote()], { 2: 5 })
        page.answer('na')

        expect(writes[0].data).toMatchObject({ id: 'v1', value: 'na' })
        expect(page.getCounts()).toEqual({ 2: 4, na: 1 })
    })

    test('keeps the creation date of an answer changed after it was written', async () => {
        const page = openPage()
        page.answer(2)
        // Not written yet: the document may not exist
        page.answer(3)
        expect(writes[1].data.createdAt).toBe('serverTimestamp')

        writes[0].succeed()
        writes[1].succeed()
        await waitForReducers()
        for (const value of [1, null, 2] as const) {
            page.answer(value)
            const { data, options, succeed } = writes[writes.length - 1]
            expect(data).not.toHaveProperty('createdAt')
            expect(options).toEqual({ merge: true })
            expect(data.updatedAt).toBe('serverTimestamp')
            succeed()
            await waitForReducers()
        }
    })

    test('dates an answer changed after a reset of the votes', async () => {
        const page = openPage()
        page.answer(2)
        writes[0].succeed()
        await waitForReducers()

        // The write below makes the document again
        firestoreGet.mockResolvedValue({
            exists: () => true,
            get: () => undefined,
        })
        page.answer(3)
        writes[1].succeed()
        await waitForReducers()
        expect(writes[2]).toMatchObject({
            data: { createdAt: 'serverTimestamp' },
            options: { merge: true },
        })
        expect(writes).toHaveLength(3)
    })

    test('removes the answer, and writes nothing for the same one', () => {
        const page = openPage([savedVote()], { 2: 5 })
        page.answer(2)
        expect(writes).toHaveLength(0)

        page.answer(null)
        expect(writes[0].data).toMatchObject({
            value: 2,
            status: VOTE_STATUS_DELETED,
        })
        expect(page.getCounts()).toEqual({ 2: 4 })

        page.answer(null)
        expect(writes).toHaveLength(1)
        page.answer(2)
        expect(writes[1].data.status).toBe(VOTE_STATUS_ACTIVE)
        expect(page.getCounts()).toEqual({ 2: 5 })
    })

    test('gives an answer to the vote of an old page, which had none', () => {
        const page = openPage([savedVote({ value: undefined })])
        page.answer(1)
        expect(page.getCounts()).toEqual({ 1: 1 })
    })

    test('leaves the votes on other talks and other items alone', () => {
        const page = openPage([
            savedVote({ id: 'other talk', talkId: 't2' }),
            savedVote({ id: 'other item', voteItemId: 'note' }),
        ])
        page.answer(3)
        expect(writes[0].data).toMatchObject({ id: 'v1', talkId: 't1' })
    })

    test('removes the active vote when another tab made two of them', () => {
        const page = openPage([
            savedVote({ id: 'v0', status: VOTE_STATUS_DELETED }),
            savedVote(),
        ])
        page.answer(null)
        expect(writes[0].data).toMatchObject({
            id: 'v1',
            status: VOTE_STATUS_DELETED,
        })
    })

    test('puts the last written answer back when the last write fails', async () => {
        const page = openPage([savedVote({ value: 1 })], { 1: 1 })
        page.answer(2)
        page.answer(3)
        writes[0].succeed()
        await waitForReducers()
        expect(page.getVote()).toMatchObject({ value: 3, pending: true })

        writes[1].fail(new Error('offline'))
        await waitForReducers()
        expect(page.getVote()).toMatchObject({ value: 2, pending: false })
        expect(page.getCounts()).toEqual({ 1: 0, 2: 1 })
        expect(page.getError()).toContain('offline')
    })

    test('leaves the results loaded since a refused answer alone', async () => {
        const page = openPage([savedVote({ value: 1 })], { 1: 5, 2: 3 })
        page.answer(2)
        page.loadCounts({ 1: 5, 2: 4 })
        writes[0].fail(new Error('offline'))
        await waitForReducers()

        expect(page.getCounts()).toEqual({ 1: 5, 2: 4 })
    })

    test.each([
        ['both', false, { 2: 5 }],
        ['only the removal', true, { 2: 5, 3: 1 }],
    ])(
        'undoes its own change of the counts with two votes: %s refused',
        async (_name, isAnswerSaved, counts) => {
            const page = openPage(
                [
                    savedVote({ id: 'v0', status: VOTE_STATUS_DELETED }),
                    savedVote(),
                ],
                { 2: 5 }
            )
            page.answer(null)
            page.answer(3)
            expect(writes.map(({ data }) => data.id)).toEqual(['v1', 'v0'])
            writes[0].fail(new Error('refused'))
            if (isAnswerSaved) {
                writes[1].succeed()
            } else {
                writes[1].fail(new Error('refused'))
            }
            await waitForReducers()

            expect(page.getCounts()).toEqual(counts)
        }
    )

    test('forgets a new vote when none of its answers were written', async () => {
        const page = openPage()
        page.answer(2)
        page.answer(3)
        writes[0].fail(new Error('refused'))
        await waitForReducers()
        expect(page.getVote()).toMatchObject({ value: 3, pending: true })

        writes[1].fail(new Error('refused'))
        await waitForReducers()
        expect(page.getVote()).toBeUndefined()
        expect(page.getCounts()).toEqual({})
    })
})
