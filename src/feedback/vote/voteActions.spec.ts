import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
    removeUpVoteOnTextVoteItemVote,
    upVoteOnTextVoteItemVote,
} from './actions/upVoteOnTextVoteItemVote'
import { removeVote, voteFor } from './voteActions'
import { voteReducer, type VoteState } from './voteReducer'
import { GET_USER_VOTES_SUCCESS } from './voteActionTypes'
import { projectReducer, type ProjectState } from '../project/projectReducer'
import { GET_PROJECT_VOTE_RESULT_SUCCESS } from '../project/projectActionTypes'
import { getVoteId } from './getVoteId'
import { findReusableVote } from './findReusableVote'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_STATUS_HIDDEN,
    VOTE_TYPE_BOOLEAN,
    VOTE_TYPE_TEXT,
    VOTE_TYPE_TEXT_PLUS,
} from '../../core/contants'
import type { Timestamp } from 'firebase/firestore'
import type { TFunction } from 'i18next'
import type {
    AggregatedTextVotes,
    FirestoreDate,
    Vote,
    VoteItem,
} from '../../core/models'
import type { AppDispatch, RootState } from '../../store'

const firestoreSet = vi.hoisted(() => vi.fn())
const firestoreDoc = vi.hoisted(() =>
    vi.fn((_db: unknown, ...segments: string[]) => segments.join('/'))
)

vi.mock('firebase/firestore', () => ({
    doc: firestoreDoc,
    setDoc: firestoreSet,
    // A new object for each write, like the SDK
    serverTimestamp: () => ({ type: 'serverTimestamp' }),
    Timestamp: { now: () => 'now' },
}))
vi.mock('../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('./getVoteId', () => ({ getVoteId: vi.fn() }))
vi.mock('./actions/isVoteAllowed', () => ({ isVoteAllowed: () => true }))
vi.mock('./voteSelectors', () => ({
    getCurrentUserVotesSelector: (state: RootState) =>
        state.votes.currentUserVotes,
}))
vi.mock('../project/projectSelectors', () => ({
    getProjectSelector: () => ({ id: 'p1', name: 'Project' }),
    getProjectVoteResultsSelector: (state: RootState) =>
        state.project.talkVotes,
}))
vi.mock('../talk/core/talkSelectors', () => ({
    getSelectedTalkIdSelector: () => 't1',
}))
vi.mock('../auth/authSelectors', () => ({
    getUserSelector: () => ({ uid: 'u1' }),
}))
vi.mock('../utils/track', () => ({ trackVote: vi.fn(), trackUnvote: vi.fn() }))

const translate = ((key: string) => key) as TFunction

// Dates are irrelevant here
const date = {} as FirestoreDate

/** The dates of the results, any other than now. */
const savedAt = {} as Timestamp

const booleanItem: VoteItem = {
    id: 'vi1',
    type: VOTE_TYPE_BOOLEAN,
    name: 'Fun',
}

const textItem: VoteItem = {
    id: 'vi2',
    type: VOTE_TYPE_TEXT,
    name: 'Comment',
}

const deletedVote: Vote = {
    id: 'v1',
    projectId: 'p1',
    talkId: 't1',
    voteItemId: 'vi1',
    userId: 'u1',
    status: VOTE_STATUS_DELETED,
    createdAt: date,
    updatedAt: date,
}

const textVote: Vote = {
    id: 'c1',
    projectId: 'p1',
    talkId: 't1',
    voteItemId: 'vi2',
    userId: 'u1',
    status: VOTE_STATUS_ACTIVE,
    text: 'old',
    createdAt: date,
    updatedAt: date,
}

/** The aggregated results of the text vote item: the comment has 5 votes. */
const textResults = (): AggregatedTextVotes => ({
    c1: {
        text: 'old',
        plus: 5,
        userId: 'u1',
        createdAt: savedAt,
        updatedAt: savedAt,
    },
})

// An action the project reducer ignores, to read its initial state
const INIT_ACTION = { type: '@@init' } as never

/** A store holding the vote and project (aggregated results) reducers. */
const createStore = (currentUserVotes: VoteState['currentUserVotes']) => {
    let votes: VoteState = {
        currentUserVotes,
        userVotesSettled: true,
        errorVotePost: null,
        errorVotesLoad: null,
    }
    let project: ProjectState = {
        ...projectReducer(undefined, INIT_ACTION),
        talkVotes: { t1: { vi2: textResults() } },
    }
    const dispatch = vi.fn((action) => {
        votes = voteReducer(votes, action)
        project = projectReducer(project, action)
    }) as unknown as AppDispatch
    const getState = () => ({ votes, project }) as unknown as RootState
    return {
        dispatch,
        getState,
        votes: () => votes.currentUserVotes,
        results: () => project.talkVotes?.t1?.vi2 as AggregatedTextVotes,
        /** The votes on the boolean item, counted from 0. */
        count: () => project.talkVotes?.t1?.vi1,
    }
}

/** Lets the mocked write settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve))

beforeEach(() => {
    firestoreSet.mockReset()
    firestoreDoc.mockClear()
    firestoreSet.mockRejectedValue(new Error('offline'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('voteFor write failure', () => {
    test('drops a new vote', async () => {
        vi.mocked(getVoteId).mockReturnValue(['new-id'])
        const store = createStore({})

        voteFor(
            't1',
            booleanItem,
            null,
            translate
        )(store.dispatch, store.getState, undefined)
        await settle()

        expect(store.votes()).toEqual({})
    })

    test('restores the re-used vote document as it was', async () => {
        vi.mocked(getVoteId).mockReturnValue([deletedVote.id, deletedVote])
        const store = createStore({ [deletedVote.id]: deletedVote })

        voteFor(
            't1',
            booleanItem,
            null,
            translate
        )(store.dispatch, store.getState, undefined)
        await settle()

        expect(store.votes()[deletedVote.id]).toEqual({
            ...deletedVote,
            pending: false,
        })
    })

    test('keeps the edited comment and its votes in the results', async () => {
        vi.mocked(getVoteId).mockReturnValue([textVote.id, textVote])
        const store = createStore({ [textVote.id]: textVote })

        voteFor(
            't1',
            textItem,
            'new',
            translate
        )(store.dispatch, store.getState, undefined)
        await settle()

        expect(store.votes()[textVote.id]).toEqual({
            ...textVote,
            pending: false,
        })
        expect(store.results().c1).toMatchObject({ text: 'old', plus: 5 })
    })
})

describe('voteFor over a write that is not saved yet', () => {
    let answered: Promise<unknown>

    /** Accepts (true) or refuses the next writes one by one, like the SDK. */
    const answerWrites = (...answers: boolean[]) => {
        answered = Promise.resolve()
        for (const isSaved of answers) {
            const turn = answered.then(settle)
            answered = turn
            firestoreSet.mockImplementationOnce(async () => {
                await turn
                if (!isSaved) {
                    throw new Error('refused')
                }
            })
        }
        answered = answered.then(settle)
    }

    beforeEach(() => {
        // Re-uses the vote of the store
        vi.mocked(getVoteId).mockImplementation((voteItem, _id, getState) => {
            const vote = Object.values(getState().votes.currentUserVotes).find(
                ({ voteItemId }) => voteItemId === voteItem.id
            )
            return vote ? [vote.id, vote] : ['new-id']
        })
    })

    const activeVote: Vote = { ...deletedVote, status: VOTE_STATUS_ACTIVE }

    // [removal saved, new vote saved, status and count on the page]
    const outcomes = [
        [true, true, VOTE_STATUS_ACTIVE, 0],
        [true, false, VOTE_STATUS_DELETED, -1],
        [false, true, VOTE_STATUS_ACTIVE, 0],
        [false, false, VOTE_STATUS_ACTIVE, 0],
    ] as const

    test.each(outcomes)(
        'shows the last saved vote: removal %j, new vote %j',
        async (isRemoved, isAdded, status, count) => {
            answerWrites(isRemoved, isAdded)
            const store = createStore({ [activeVote.id]: activeVote })
            removeVote(activeVote, translate)(
                store.dispatch,
                store.getState,
                undefined
            )
            voteFor(
                't1',
                booleanItem,
                null,
                translate
            )(store.dispatch, store.getState, undefined)
            await answered

            expect(store.votes()[activeVote.id]).toMatchObject({
                status,
                pending: false,
            })
            expect(store.count()).toBe(count)
        }
    )

    test.each(outcomes)(
        'shows the last saved up-vote: removal %j, new up-vote %j',
        async (isRemoved, isAdded, status, count) => {
            answerWrites(isRemoved, isAdded)
            const upVote: Vote = {
                ...activeVote,
                voteItemId: 'vi2',
                voteType: VOTE_TYPE_TEXT_PLUS,
                voteId: 'c1',
            }
            const store = createStore({ [upVote.id]: upVote })
            removeUpVoteOnTextVoteItemVote(upVote, translate)(
                store.dispatch,
                store.getState,
                undefined
            )
            upVoteOnTextVoteItemVote(
                textItem,
                {
                    ...textVote,
                    text: 'old',
                    plus: 4,
                    createdAt: null,
                    updatedAt: new Date(),
                },
                translate
            )(store.dispatch, store.getState, undefined)
            await answered

            expect(store.votes()[upVote.id]).toMatchObject({
                status,
                pending: false,
            })
            expect(store.results().c1.plus).toBe(5 + count)
        }
    )

    const saveComments = async (
        store: ReturnType<typeof createStore>,
        texts: string[]
    ) => {
        for (const text of texts) {
            voteFor(
                't1',
                textItem,
                text,
                translate
            )(store.dispatch, store.getState, undefined)
        }
        await answered
    }

    test.each([
        [[true, false, false], 'edit 1'],
        [[false, true, false], 'edit 2'],
        [[false, false, true], 'edit 3'],
        [[false, false, false], 'old'],
    ])('shows the last saved of three edits: %j', async (answers, text) => {
        answerWrites(...answers)
        const store = createStore({ [textVote.id]: textVote })
        await saveComments(store, ['edit 1', 'edit 2', 'edit 3'])

        expect(store.votes()[textVote.id]).toMatchObject({
            text,
            pending: false,
        })
        expect(store.results().c1).toMatchObject({ text, plus: 5 })
    })

    test('drops a new comment when it fails with its edit', async () => {
        answerWrites(false, false)
        const store = createStore({})
        await saveComments(store, ['new', 'edit'])

        expect(store.votes()).toEqual({})
        expect(store.results()).toEqual(textResults())
    })

    test('keeps a vote pending until its last write ends', async () => {
        answerWrites(true)
        let saveSecondEdit = () => {}
        firestoreSet.mockReturnValueOnce(
            new Promise<void>((resolve) => {
                saveSecondEdit = resolve
            })
        )
        const store = createStore({ [textVote.id]: textVote })
        await saveComments(store, ['edit 1', 'edit 2'])
        expect(store.votes()[textVote.id].pending).toBe(true)

        saveSecondEdit()
        await settle()
        expect(store.votes()[textVote.id].pending).toBe(false)
    })
})

describe('voteFor on an existing comment', () => {
    test('keeps the votes of an edited comment', async () => {
        firestoreSet.mockResolvedValue(undefined)
        vi.mocked(getVoteId).mockReturnValue([textVote.id, textVote])
        const store = createStore({ [textVote.id]: textVote })

        voteFor(
            't1',
            textItem,
            'new',
            translate
        )(store.dispatch, store.getState, undefined)
        await settle()

        expect(store.results().c1).toMatchObject({ text: 'new', plus: 5 })
    })

    test('keeps a comment hidden by the moderation hidden', async () => {
        firestoreSet.mockResolvedValue(undefined)
        const hiddenVote: Vote = { ...textVote, status: VOTE_STATUS_HIDDEN }
        vi.mocked(getVoteId).mockReturnValue([hiddenVote.id, hiddenVote])
        const store = createStore({ [hiddenVote.id]: hiddenVote })
        const resultsBefore = store.results()

        voteFor(
            't1',
            textItem,
            'edited',
            translate
        )(store.dispatch, store.getState, undefined)
        await settle()

        expect(firestoreSet.mock.calls[0][0]).toBe('projects/p1/userVotes/c1')
        expect(firestoreSet.mock.calls[0][1].status).toBe(VOTE_STATUS_HIDDEN)
        expect(store.results()).toBe(resultsBefore)
    })
})

describe('removeVote write failure', () => {
    test('restores the vote of the store, not an older copy', async () => {
        const editedVote: Vote = { ...textVote, text: 'edited' }
        const store = createStore({ [textVote.id]: editedVote })

        // An older copy than the one of the store
        removeVote(textVote, translate)(
            store.dispatch,
            store.getState,
            undefined
        )
        await settle()

        expect(store.votes()[textVote.id]).toEqual({
            ...editedVote,
            pending: false,
        })
        // With its votes and dates
        expect(store.results()).toEqual({
            c1: { ...textResults().c1, text: 'edited' },
        })
    })

    test('keeps the votes the comment got since', async () => {
        const store = createStore({ [textVote.id]: textVote })
        removeVote(textVote, translate)(
            store.dispatch,
            store.getState,
            undefined
        )
        expect(store.results()).toEqual({})

        // An event with live votes: the results still hold the comment
        const newResults = { c1: { ...textResults().c1, plus: 6 } }
        store.dispatch({
            type: GET_PROJECT_VOTE_RESULT_SUCCESS,
            payload: { id: 't1', vi2: newResults },
        })
        await settle()

        expect(store.results()).toEqual(newResults)
    })

    test('leaves out a comment that was not in the results', async () => {
        const store = createStore({ c2: { ...textVote, id: 'c2' } })
        removeVote({ ...textVote, id: 'c2' }, translate)(
            store.dispatch,
            store.getState,
            undefined
        )
        await settle()

        expect(store.votes().c2.status).toBe(VOTE_STATUS_ACTIVE)
        expect(store.results()).toEqual(textResults())
    })
})

describe('removeVote refused', () => {
    test('then edits the comment saved since, not the one restored', async () => {
        const editedVoteIds: string[] = []
        vi.mocked(getVoteId).mockImplementation(
            (_item, _id, getState, data) => {
                const vote = findReusableVote(
                    Object.values(getState().votes.currentUserVotes),
                    data ?? null
                )
                editedVoteIds.push(vote?.id ?? 'none')
                return vote ? [vote.id, vote] : ['new-id']
            }
        )
        const store = createStore({ [textVote.id]: textVote })
        const save = (text: string) =>
            voteFor(
                't1',
                textItem,
                text,
                translate
            )(store.dispatch, store.getState, undefined)
        removeVote(textVote, translate)(
            store.dispatch,
            store.getState,
            undefined
        )
        firestoreSet.mockResolvedValue(undefined)
        save('new')
        await settle()
        expect(Object.keys(store.votes()).sort()).toEqual(['c1', 'new-id'])

        // The field shows the new comment
        save('new, edited')
        await settle()

        expect(editedVoteIds).toEqual(['none', 'new-id'])
        expect(store.results()).toMatchObject({
            c1: { text: 'old', plus: 5 },
            'new-id': { text: 'new, edited', plus: 1 },
        })
    })

    test('keeps a comment hidden by the moderation out of the results', async () => {
        const hiddenVote: Vote = {
            ...textVote,
            id: 'hidden',
            status: VOTE_STATUS_HIDDEN,
        }
        const store = createStore({ [hiddenVote.id]: hiddenVote })
        removeVote(hiddenVote, translate)(
            store.dispatch,
            store.getState,
            undefined
        )
        await settle()

        expect(store.votes()[hiddenVote.id].status).toBe(VOTE_STATUS_HIDDEN)
        expect(store.results()).toEqual(textResults())
    })

    test('drops a vote never saved, reloaded while it was being written', async () => {
        vi.mocked(getVoteId).mockReturnValue(['new-id'])
        const store = createStore({})
        voteFor(
            't1',
            booleanItem,
            null,
            translate
        )(store.dispatch, store.getState, undefined)
        // Firestore reads include the local writes, without the pending flag
        const { pending: _, ...reloadedVote } = store.votes()['new-id']
        store.dispatch({
            type: GET_USER_VOTES_SUCCESS,
            payload: { 'new-id': reloadedVote },
        })
        removeVote(reloadedVote, translate)(
            store.dispatch,
            store.getState,
            undefined
        )
        await settle()

        expect(store.votes()).toEqual({})
        expect(store.count()).toBe(0)
    })
})

describe('removeVote of a comment that failed to save', () => {
    test('writes nothing and changes nothing', () => {
        const store = createStore({})

        // The failed write dropped the comment from the store
        removeVote(textVote, translate)(
            store.dispatch,
            store.getState,
            undefined
        )

        expect(firestoreSet).not.toHaveBeenCalled()
        expect(store.dispatch).not.toHaveBeenCalled()
    })
})
