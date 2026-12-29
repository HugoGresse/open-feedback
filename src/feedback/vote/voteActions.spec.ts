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
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_STATUS_HIDDEN,
    VOTE_TYPE_BOOLEAN,
    VOTE_TYPE_TEXT,
    VOTE_TYPE_TEXT_PLUS,
} from '../../core/contants'
import { Timestamp } from 'firebase/firestore'
import type { TFunction } from 'i18next'
import type { TextVoteResult } from '../talk/core/getVoteResultSelectorSelector'
import type {
    AggregatedTextVotes,
    FirestoreDate,
    TalkVotes,
    Vote,
    VoteItem,
} from '../../core/models'
import type { AppDispatch, AppThunk, RootState } from '../../store'

const firestoreSet = vi.hoisted(() => vi.fn())
const firestoreGet = vi.hoisted(() => vi.fn())
const firestoreDoc = vi.hoisted(() =>
    vi.fn((_db: unknown, ...segments: string[]) => segments.join('/'))
)

vi.mock('firebase/firestore', () => ({
    doc: firestoreDoc,
    getDoc: firestoreGet,
    setDoc: firestoreSet,
    // A new object for each write, like the SDK
    serverTimestamp: () => ({ type: 'serverTimestamp' }),
    Timestamp: Object.assign(class {}, { now: () => 'now' }),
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
const createStore = (
    currentUserVotes: VoteState['currentUserVotes'],
    talkVotes: TalkVotes | null = { vi1: 0, vi2: textResults() }
) => {
    let votes: VoteState = {
        currentUserVotes,
        userVotesSettled: true,
        errorVotePost: null,
        errorVotesLoad: null,
    }
    let project: ProjectState = projectReducer(undefined, INIT_ACTION)
    const dispatch = vi.fn((action) => {
        votes = voteReducer(votes, action)
        project = projectReducer(project, action)
    }) as unknown as AppDispatch
    const getState = () => ({ votes, project }) as unknown as RootState
    /** Loads the results of the talk, again when it has live votes. */
    const loadResults = (results: TalkVotes) => {
        dispatch({
            type: GET_PROJECT_VOTE_RESULT_SUCCESS,
            payload: { ...results, id: 't1' },
        })
    }
    if (talkVotes) {
        loadResults(talkVotes)
    }
    vi.mocked(dispatch).mockClear()
    return {
        dispatch,
        getState,
        loadResults,
        run: (thunk: AppThunk) => thunk(dispatch, getState, undefined),
        votes: () => votes.currentUserVotes,
        results: () => project.talkVotes?.t1?.vi2 as AggregatedTextVotes,
        /** The votes on the boolean item. */
        count: () => project.talkVotes?.t1?.vi1,
    }
}

/** Lets the mocked write settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve))

/** Makes getVoteId find the vote of the store. */
const reuseVoteOfStore = () => {
    vi.mocked(getVoteId).mockImplementation((voteItem, _id, getState) => {
        const vote = Object.values(getState().votes.currentUserVotes).find(
            ({ voteItemId }) => voteItemId === voteItem.id
        )
        return vote ? [vote.id, vote] : ['new-id']
    })
}

beforeEach(() => {
    firestoreSet.mockReset()
    firestoreDoc.mockClear()
    firestoreSet.mockRejectedValue(new Error('offline'))
    firestoreGet.mockReset()
    firestoreGet.mockResolvedValue({ exists: () => false })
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
        // Not dated now
        expect(store.results()).toEqual(textResults())
    })
})

describe('a refused write', () => {
    const activeVote: Vote = { ...deletedVote, status: VOTE_STATUS_ACTIVE }
    const upVote: Vote = {
        ...activeVote,
        id: 'up1',
        voteItemId: 'vi2',
        voteType: VOTE_TYPE_TEXT_PLUS,
        voteId: 'c1',
    }
    const shownComment: TextVoteResult = {
        id: 'c1',
        text: 'old',
        plus: 5,
        userId: 'u2',
        createdAt: null,
        updatedAt: new Date(),
    }

    const writes: [string, Vote[], () => AppThunk][] = [
        ['a new vote', [], () => voteFor('t1', booleanItem, null, translate)],
        [
            'the removal of a vote',
            [activeVote],
            () => removeVote(activeVote, translate),
        ],
        [
            'a new up-vote',
            [],
            () => upVoteOnTextVoteItemVote(textItem, shownComment, translate),
        ],
        [
            'the removal of an up-vote',
            [upVote],
            () => removeUpVoteOnTextVoteItemVote(upVote, translate),
        ],
        [
            'the edit of a comment',
            [textVote],
            () => voteFor('t1', textItem, 'new', translate, textVote),
        ],
        [
            'the removal of a comment',
            [textVote],
            () => removeVote(textVote, translate),
        ],
    ]

    beforeEach(() => {
        vi.mocked(getVoteId).mockReturnValue(['new-id'])
    })

    test.each(writes)(
        'puts the results back as they were: %s',
        async (_name, votes, write) => {
            const store = createStore(
                Object.fromEntries(votes.map((vote) => [vote.id, vote])),
                { vi1: 5, vi2: textResults() }
            )
            const before = store.getState().project.talkVotes
            store.run(write())
            expect(store.getState().project.talkVotes).not.toEqual(before)
            await settle()

            expect(store.getState().project.talkVotes).toEqual(before)
        }
    )

    test.each(writes)(
        'leaves the results loaded since the click alone: %s',
        async (_name, votes, write) => {
            const store = createStore(
                Object.fromEntries(votes.map((vote) => [vote.id, vote])),
                { vi1: 5, vi2: textResults() }
            )
            store.run(write())
            const loaded = {
                vi1: 6,
                vi2: { c1: { ...textResults().c1, plus: 6 } },
            }
            store.loadResults(loaded)
            await settle()

            expect(store.getState().project.talkVotes).toEqual({
                t1: { ...loaded, id: 't1' },
            })
        }
    )

    test('does not bring back a comment reset by the organizers since', async () => {
        const store = createStore({ [textVote.id]: textVote })
        store.run(removeVote(textVote, translate))
        store.loadResults({})
        await settle()

        expect(store.getState().project.talkVotes).toEqual({
            t1: { id: 't1' },
        })
    })

    // Two votes of the user on one item, one of them made by another tab
    test.each([
        [false, false, 5],
        [false, true, 4],
        [true, false, 4],
        [true, true, 3],
    ])(
        'undoes its own change of a count: removals saved %j and %j',
        async (isFirstSaved, isSecondSaved, count) => {
            const otherVote: Vote = { ...activeVote, id: 'v2' }
            const store = createStore(
                { [activeVote.id]: activeVote, [otherVote.id]: otherVote },
                { vi1: 5 }
            )
            for (const [vote, isSaved] of [
                [activeVote, isFirstSaved],
                [otherVote, isSecondSaved],
            ] as const) {
                if (isSaved) {
                    firestoreSet.mockResolvedValueOnce(undefined)
                } else {
                    firestoreSet.mockRejectedValueOnce(new Error('refused'))
                }
                store.run(removeVote(vote, translate))
            }
            expect(store.count()).toBe(3)
            await settle()

            expect(store.count()).toBe(count)
        }
    )

    test('leaves results that are still loading alone', async () => {
        const hiddenVote: Vote = { ...textVote, status: VOTE_STATUS_HIDDEN }
        const store = createStore({ [hiddenVote.id]: hiddenVote }, null)
        store.run(voteFor('t1', textItem, 'edited', translate, hiddenVote))
        store.run(voteFor('t1', booleanItem, null, translate))
        await settle()

        // The page tells loaded results by their presence
        expect(store.getState().project.talkVotes?.t1).toBeUndefined()
    })

    test('keeps the other changes made to the results since', async () => {
        const store = createStore(
            { [textVote.id]: textVote, [activeVote.id]: activeVote },
            { vi1: 5, vi2: { ...textResults(), c2: textResults().c1 } }
        )
        // Refused, while the up-vote of another comment is saved
        store.run(voteFor('t1', textItem, 'new', translate, textVote))
        firestoreSet.mockResolvedValue(undefined)
        store.run(
            upVoteOnTextVoteItemVote(
                textItem,
                { ...shownComment, id: 'c2' },
                translate
            )
        )
        await settle()

        expect(store.results().c1).toEqual(textResults().c1)
        expect(store.results().c2.plus).toBe(6)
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

    beforeEach(reuseVoteOfStore)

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

    // [removal saved, results loaded between the clicks, count on the page]
    test.each([
        // Loaded before the removal was counted
        [false, 5, 5],
        [true, 4, 4],
    ])(
        'keeps results loaded between two clicks: removal %j, loaded %j',
        async (isRemoved, loadedCount, count) => {
            answerWrites(isRemoved, false)
            const store = createStore(
                { [activeVote.id]: activeVote },
                { vi1: 5 }
            )
            store.run(removeVote(activeVote, translate))
            store.loadResults({ vi1: loadedCount })
            store.run(voteFor('t1', booleanItem, null, translate))
            await answered

            expect(store.count()).toBe(count)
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
    test('edits the comment shown, not another one of the user', async () => {
        firestoreSet.mockResolvedValue(undefined)
        // The other one comes first
        vi.mocked(getVoteId).mockReturnValue([textVote.id, textVote])
        const shownVote: Vote = { ...textVote, id: 'c2', text: 'shown' }
        const store = createStore({ c1: textVote, c2: shownVote })

        voteFor(
            't1',
            textItem,
            'new',
            translate,
            shownVote
        )(store.dispatch, store.getState, undefined)
        await settle()

        expect(firestoreSet.mock.calls[0][0]).toBe('projects/p1/userVotes/c2')
        expect(store.votes()).toMatchObject({
            c1: { text: 'old' },
            c2: { text: 'new' },
        })
    })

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
        const editedResults = { c1: { ...textResults().c1, text: 'edited' } }
        const store = createStore(
            { [textVote.id]: editedVote },
            { vi2: editedResults }
        )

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
        expect(store.results()).toEqual(editedResults)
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
        store.loadResults({ vi2: newResults })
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
    test('puts back a comment shown again since the user votes loaded', async () => {
        const store = createStore({
            [textVote.id]: { ...textVote, status: VOTE_STATUS_HIDDEN },
        })
        removeVote(textVote, translate)(
            store.dispatch,
            store.getState,
            undefined
        )
        expect(store.results()).toEqual({})
        await settle()

        expect(store.results()).toEqual(textResults())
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

describe('the creation date of a vote', () => {
    /** The only document Firestore holds, undefined when there is none. */
    let savedDocument: Record<string, unknown> | undefined

    /** Dates each write by its rank. Refuses the ones of these ranks. */
    const mockFirestore = ({ refused = [] as number[] } = {}) => {
        let rank = 0
        firestoreSet.mockImplementation((_ref, data, options) => {
            const fields = Object.entries(data)
            if (fields.some(([, value]) => value === undefined)) {
                throw new Error('Unsupported field value: undefined')
            }
            rank++
            if (refused.includes(rank)) {
                return Promise.reject(new Error('refused'))
            }
            const datedFields = fields.map(([field, value]) => {
                const { type } = (value ?? {}) as { type?: string }
                return [
                    field,
                    type === 'serverTimestamp' ? `write ${rank}` : value,
                ]
            })
            savedDocument = {
                ...(options?.merge && savedDocument),
                ...Object.fromEntries(datedFields),
            }
            return Promise.resolve()
        })
        firestoreGet.mockImplementation(async () => {
            const read = savedDocument
            return {
                exists: () => read !== undefined,
                get: (field: string) => read?.[field],
            }
        })
    }

    beforeEach(() => {
        savedDocument = undefined
        reuseVoteOfStore()
    })

    const upVotedComment: TextVoteResult = {
        id: 'c1',
        text: 'old',
        plus: 5,
        userId: 'u2',
        createdAt: null,
        updatedAt: new Date(),
    }
    const writeComment = (text: string) =>
        voteFor('t1', textItem, text, translate)
    const vote = () => voteFor('t1', booleanItem, null, translate)
    const upVote = () =>
        upVoteOnTextVoteItemVote(textItem, upVotedComment, translate)

    test('stays the one of the first write when a comment is edited', async () => {
        mockFirestore()
        const store = createStore({})
        for (const text of ['new', 'edit 1', 'edit 2']) {
            store.run(writeComment(text))
            await settle()
        }

        expect(savedDocument).toMatchObject({
            text: 'edit 2',
            createdAt: 'write 1',
            updatedAt: 'write 3',
        })
    })

    test('stays the one of the first write with two edits in flight', async () => {
        mockFirestore()
        const store = createStore({})
        store.run(writeComment('new'))
        await settle()
        store.run(writeComment('edit 1'))
        store.run(writeComment('edit 2'))
        await settle()

        expect(savedDocument).toMatchObject({
            text: 'edit 2',
            createdAt: 'write 1',
        })
    })

    describe.each([
        ['vote', vote, removeVote],
        ['up-vote', upVote, removeUpVoteOnTextVoteItemVote],
    ])('when a %s is removed and made again', (_name, add, remove) => {
        const addAndRemove = async () => {
            mockFirestore()
            const store = createStore({})
            store.run(add())
            await settle()
            store.run(remove(store.votes()['new-id'], translate))
            await settle()
            return store
        }

        test('stays the one of the first write', async () => {
            const store = await addAndRemove()
            store.run(add())
            await settle()

            expect(savedDocument).toMatchObject({
                status: VOTE_STATUS_ACTIVE,
                createdAt: 'write 1',
                updatedAt: 'write 3',
            })
        })

        test('is a new one after a reset of the votes', async () => {
            const store = await addAndRemove()
            savedDocument = undefined
            store.run(add())
            await settle()

            expect(savedDocument).toMatchObject({
                status: VOTE_STATUS_ACTIVE,
                createdAt: 'write 4',
                updatedAt: 'write 3',
            })
        })

        test('is written again as it was loaded', async () => {
            mockFirestore()
            const createdAt = new Timestamp(1, 0)
            const isUpVote = add === upVote
            const loadedVote: Vote = {
                ...deletedVote,
                ...(isUpVote && {
                    voteItemId: 'vi2',
                    voteType: VOTE_TYPE_TEXT_PLUS,
                    voteId: 'c1',
                }),
                createdAt,
            }
            const store = createStore({ [loadedVote.id]: loadedVote })
            store.run(add())
            await settle()

            // Even when an organizer deleted the document since
            expect(savedDocument?.createdAt).toBe(createdAt)
            expect(firestoreGet).not.toHaveBeenCalled()
        })
    })

    test('is a new one for a comment edited after a reset of the votes', async () => {
        mockFirestore()
        const store = createStore({})
        store.run(writeComment('new'))
        await settle()
        savedDocument = undefined
        store.run(writeComment('edit'))
        await settle()

        expect(savedDocument).toMatchObject({
            text: 'edit',
            createdAt: 'write 3',
            updatedAt: 'write 2',
        })
    })

    test('does not report a vote as refused when its date can not be read', async () => {
        mockFirestore()
        firestoreGet.mockRejectedValue(new Error('offline'))
        const warn = vi.spyOn(console, 'warn').mockReturnValue(undefined)
        const store = createStore({})
        store.run(writeComment('new'))
        await settle()
        store.run(writeComment('edit'))
        await settle()

        expect(warn).toHaveBeenCalledOnce()
        expect(store.getState().votes.errorVotePost).toBeNull()
        expect(store.votes()['new-id']).toMatchObject({
            text: 'edit',
            pending: false,
        })
        warn.mockRestore()
    })

    test('is set by an edit sent before the refusal of the first write', async () => {
        mockFirestore({ refused: [1] })
        const store = createStore({})
        store.run(writeComment('new'))
        store.run(writeComment('edit'))
        await settle()

        expect(savedDocument).toMatchObject({
            text: 'edit',
            createdAt: 'write 2',
        })
    })

    test('is set by the comment written again after a refusal', async () => {
        mockFirestore({ refused: [1] })
        const store = createStore({})
        store.run(writeComment('new'))
        await settle()
        store.run(writeComment('again'))
        await settle()

        expect(savedDocument).toMatchObject({
            text: 'again',
            createdAt: 'write 2',
        })
    })

    test('is not emptied by the edit of a vote reloaded before it was saved', async () => {
        mockFirestore()
        const store = createStore({})
        store.run(writeComment('new'))
        // Firestore reads the dates of a vote being written as null
        const reloadedVote = {
            ...store.votes()['new-id'],
            createdAt: null,
        } as unknown as Vote
        store.dispatch({
            type: GET_USER_VOTES_SUCCESS,
            payload: { 'new-id': reloadedVote },
        })
        await settle()
        store.run(writeComment('edit'))
        await settle()

        expect(savedDocument).toMatchObject({
            text: 'edit',
            createdAt: 'write 1',
        })
    })

    test('is given to an old vote without one when it is edited', async () => {
        mockFirestore()
        const { createdAt: _, ...oldVote } = textVote
        savedDocument = { ...oldVote }
        const store = createStore({ c1: oldVote })
        store.run(writeComment('edit'))
        await settle()

        expect(savedDocument).toMatchObject({
            text: 'edit',
            createdAt: 'write 2',
            updatedAt: 'write 1',
        })
    })
})
