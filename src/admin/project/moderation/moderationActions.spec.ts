import { beforeEach, expect, test, vi } from 'vitest'
import { getDocs } from 'firebase/firestore'
import type { AppDispatch, RootState } from '../../../store'
import { fetchProjectTalkVotes } from '../votes/talkVotes'
import { GET_TEXT_VOTES_SUCCESS } from './moderationActionTypes'
import { getTalkComments } from './getCommentedTalks'
import { getTextUserVotes } from './moderationActions'

vi.mock('firebase/firestore', () => ({
    collection: vi.fn(),
    doc: vi.fn(),
    getDocs: vi.fn(),
    query: vi.fn(),
    serverTimestamp: vi.fn(),
    updateDoc: vi.fn(),
    where: vi.fn(),
}))
vi.mock('../../../firebase.ts', () => ({ fireStoreMainInstance: {} }))
vi.mock('../votes/talkVotes', () => ({ fetchProjectTalkVotes: vi.fn() }))
vi.mock('../core/projectSelectors', () => ({
    getSelectedProjectIdSelector: () => 'event',
}))
vi.mock('../../notification/notifcationActions', () => ({
    addNotification: vi.fn(),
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
