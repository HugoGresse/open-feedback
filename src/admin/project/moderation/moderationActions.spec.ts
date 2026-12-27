import { beforeEach, describe, expect, test, vi } from 'vitest'
import { getDocs, runTransaction, type Timestamp } from 'firebase/firestore'
import type { AppDispatch, RootState } from '../../../store'
import { fetchProjectTalkVotes } from '../votes/talkVotes'
import {
    GET_TEXT_VOTES_SUCCESS,
    HIDE_VOTE_SUCCESS,
    type ModerationTextVote,
    UNHIDE_VOTE_SUCCESS,
    VOTE_DELETED_BY_AUTHOR,
    VOTE_EDITED_BY_AUTHOR,
} from './moderationActionTypes'
import { getTalkComments } from './getCommentedTalks'
import { getTextUserVotes, hideVote, unhideVote } from './moderationActions'

vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    doc: vi.fn((_, ...path: string[]) => path.join('/')),
    getDocs: vi.fn(),
    query: vi.fn(),
    runTransaction: vi.fn(),
    serverTimestamp: () => 'now',
    where: vi.fn(),
}))
const { getIdToken } = vi.hoisted(() => ({ getIdToken: vi.fn() }))
vi.mock('../../../firebase.ts', () => ({
    authProvider: { currentUser: { getIdToken } },
    fireStoreMainInstance: {},
}))
vi.mock('../votes/talkVotes', () => ({ fetchProjectTalkVotes: vi.fn() }))
vi.mock('../core/projectSelectors', () => ({
    getSelectedProjectIdSelector: () => 'event',
}))
vi.mock('../../notification/notifcationActions', () => ({
    addNotification: vi.fn((notification) => notification),
}))

const loadComments = async () => {
    const dispatch = vi.fn()
    await getTextUserVotes()(
        dispatch as unknown as AppDispatch,
        () => ({}) as RootState,
        undefined
    )
    return dispatch.mock.calls[0][0]
}

const mockHiddenVotes = (votes: Record<string, object>) =>
    vi.mocked(getDocs).mockResolvedValue({
        docs: Object.entries(votes).map(([id, vote]) => ({
            id,
            data: () => vote,
        })),
    } as never)

beforeEach(() => {
    vi.mocked(fetchProjectTalkVotes).mockResolvedValue({})
    mockHiddenVotes({})
})

test('groups the shown and hidden comments by talk', async () => {
    vi.mocked(fetchProjectTalkVotes).mockResolvedValue({
        t1: { fun: 3, comment: { v1: { text: 'Shown' }, deleted: {} } },
        t2: { fun: 1 },
    })
    mockHiddenVotes({
        v2: { talkId: 't1', status: 'hidden', text: 'Hidden' },
        v3: { talkId: 't3', status: 'hidden', text: 'Hidden too' },
    })

    expect(await loadComments()).toEqual({
        type: GET_TEXT_VOTES_SUCCESS,
        payload: {
            t1: [
                { voteId: 'v1', talkId: 't1', status: 'active', text: 'Shown' },
                {
                    voteId: 'v2',
                    talkId: 't1',
                    status: 'hidden',
                    text: 'Hidden',
                },
            ],
            t3: [
                {
                    voteId: 'v3',
                    talkId: 't3',
                    status: 'hidden',
                    text: 'Hidden too',
                },
            ],
        },
    })
})

test.each(['constructor', 'toString'])(
    'accepts the talk id %s',
    async (talkId) => {
        mockHiddenVotes({
            v1: { talkId, status: 'hidden', text: 'Hidden' },
            v2: { talkId: 't1', status: 'hidden', text: 'Hidden' },
        })

        const { type, payload } = await loadComments()
        expect(type).toBe(GET_TEXT_VOTES_SUCCESS)
        expect(payload.t1).toHaveLength(1)
        expect(getTalkComments(payload, talkId)).toHaveLength(1)
    }
)

test('keeps the id of the document whatever its fields', async () => {
    mockHiddenVotes({
        v1: { talkId: 't1', status: 'hidden', text: 'Hidden', voteId: 'v2' },
    })

    const { payload } = await loadComments()
    expect(payload.t1[0].voteId).toBe('v1')
})

describe.each([
    {
        name: 'hideVote',
        action: hideVote,
        listed: 'active',
        saved: { status: 'hidden', updatedAt: 'now', hiddenAt: 'now' },
        success: HIDE_VOTE_SUCCESS,
        failKey: 'moderation.hideVoteFail',
    },
    {
        name: 'unhideVote',
        action: unhideVote,
        listed: 'hidden',
        saved: { status: 'active', updatedAt: 'now', unhiddenAt: 'now' },
        success: UNHIDE_VOTE_SUCCESS,
        failKey: 'moderation.unhideVoteFail',
    },
])('$name', ({ action, listed, saved, success, failKey }) => {
    const vote = {
        voteId: 'v1',
        talkId: 't1',
        status: listed,
        text: 'Read',
        plus: 2,
    } as ModerationTextVote
    // As its author last wrote it
    const current = { ...vote, updatedAt: 'then' }
    const update = vi.fn()

    const mockStoredVote = (status: string, text = 'Read') =>
        vi.mocked(runTransaction).mockImplementation((_, run) =>
            run({
                get: async () => ({
                    data: () => ({ status, text, updatedAt: 'then' }),
                }),
                update,
            } as never)
        )
    const moderate = async () => {
        const dispatch = vi.fn()
        await action(vote)(
            dispatch as unknown as AppDispatch,
            () => ({}) as RootState,
            undefined
        )
        return dispatch.mock.calls.map(([dispatched]) => dispatched)
    }

    beforeEach(() => {
        update.mockClear()
    })

    test('saves the decision', async () => {
        mockStoredVote(listed)

        expect(await moderate()).toEqual([{ type: success, payload: current }])
        expect(update).toHaveBeenCalledExactlyOnceWith(
            'projects/event/userVotes/v1',
            saved
        )
    })

    test('keeps a comment its author deleted so, and tells it', async () => {
        mockStoredVote('deleted')

        expect(await moderate()).toEqual([
            { type: VOTE_DELETED_BY_AUTHOR, payload: current },
            { type: 'error', i18nkey: 'moderation.deletedByAuthor' },
        ])
        // Only what makes the functions remove it from the results again
        expect(update).toHaveBeenCalledExactlyOnceWith(
            'projects/event/userVotes/v1',
            { updatedAt: 'now' }
        )
    })

    test('tells a deletion that the rules noticed first', async () => {
        mockStoredVote('deleted')
        vi.mocked(runTransaction).mockRejectedValueOnce(
            Object.assign(new Error('refused'), { code: 'permission-denied' })
        )

        expect(await moderate()).toMatchObject([
            { type: VOTE_DELETED_BY_AUTHOR },
            { i18nkey: 'moderation.deletedByAuthor' },
        ])
    })

    test('keeps the comment as it is after a failure', async () => {
        vi.mocked(runTransaction).mockRejectedValue(new Error('offline'))

        expect(await moderate()).toEqual([
            { type: 'error', i18nkey: failKey, message: 'Error: offline' },
        ])
    })

    test('fails when the session cannot be refreshed', async () => {
        // The transaction of the SDK would never end
        vi.mocked(runTransaction).mockReturnValue(new Promise(() => {}))
        getIdToken.mockRejectedValueOnce(new Error('no network'))

        expect(await moderate()).toEqual([
            { type: 'error', i18nkey: failKey, message: 'Error: no network' },
        ])
    })
})

describe('a comment its author edited since the page was loaded', () => {
    const vote = {
        voteId: 'v1',
        talkId: 't1',
        text: 'Read',
    } as ModerationTextVote
    const update = vi.fn()
    const moderate = async (action: typeof hideVote) => {
        const dispatch = vi.fn()
        await action(vote)(
            dispatch as unknown as AppDispatch,
            () => ({}) as RootState,
            undefined
        )
        return dispatch.mock.calls.map(([dispatched]) => dispatched)
    }
    const edited = { ...vote, text: 'Not read', updatedAt: 'then' }

    const mockStoredStatus = (status: string, hiddenAt?: Timestamp) => {
        update.mockClear()
        vi.mocked(runTransaction).mockImplementation((_, run) =>
            run({
                get: async () => ({
                    data: () => ({
                        status,
                        hiddenAt,
                        text: 'Not read',
                        updatedAt: 'then',
                    }),
                }),
                update,
            } as never)
        )
    }

    test('is not shown, its new text is listed to be read', async () => {
        mockStoredStatus('hidden')
        expect(await moderate(unhideVote)).toEqual([
            { type: VOTE_EDITED_BY_AUTHOR, payload: edited },
            { type: 'error', i18nkey: 'moderation.editedByAuthor' },
        ])
        expect(update).not.toHaveBeenCalled()
    })

    test('is hidden, and its new text is listed', async () => {
        mockStoredStatus('active')
        expect(await moderate(hideVote)).toEqual([
            { type: HIDE_VOTE_SUCCESS, payload: edited },
        ])
        expect(update).toHaveBeenCalledOnce()
    })

    test('is listed as shown when another organizer showed it', async () => {
        mockStoredStatus('active')
        expect(await moderate(unhideVote)).toEqual([
            { type: UNHIDE_VOTE_SUCCESS, payload: edited },
        ])
        expect(update).toHaveBeenCalledOnce()
    })

    test('is not shown when only its author stored it as active', async () => {
        mockStoredStatus('active', { toMillis: () => 1 } as Timestamp)
        expect(await moderate(unhideVote)).toEqual([
            { type: VOTE_EDITED_BY_AUTHOR, payload: edited },
            { type: 'error', i18nkey: 'moderation.editedByAuthor' },
        ])
        expect(update).not.toHaveBeenCalled()
    })
})
