import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../../../store'
import {
    importIntoEvent,
    InvalidEventDataError,
    prepareImport,
} from './importIntoEvent'

const { readExistingIds, readTalkIdsWithVotes, writeEventData } = vi.hoisted(
    () => ({
        readExistingIds: vi.fn(),
        readTalkIdsWithVotes: vi.fn(),
        writeEventData: vi.fn(),
    })
)

vi.mock('./importEventData', () => ({
    readExistingIds,
    readTalkIdsWithVotes,
    writeEventData,
}))
vi.mock('../../../../core/setupType/projectApi', () => ({
    PROJECT_TYPE_JSONURL: 'jsonurl',
    PROJECT_TYPE_JSONIMPORT: 'jsonimport',
    PROJECT_TYPE_HOVERBOARDV2: 'hoverboardv2',
}))
vi.mock('../../../../core/talks/talksActions', () => ({
    getTalks: () => 'getTalks',
}))
vi.mock('../../../../core/speakers/speakerActions', () => ({
    getSpeakers: () => 'getSpeakers',
}))

const talk = { id: 't1', title: 'Talk' }
const speaker = { id: 's1', name: 'Jane', photoUrl: 'https://a.b/c.png' }

const prepare = (sessions: object, speakers: object = {}) =>
    prepareImport('proj1', { sessions, speakers } as never)

const errorsOf = async (promise: Promise<unknown>): Promise<string[]> => {
    const error: unknown = await promise.catch((err) => err)
    if (error instanceof InvalidEventDataError) return error.errors
    throw new Error(`Not refused as invalid: ${error}`)
}

beforeEach(() => {
    vi.clearAllMocks()
    readExistingIds.mockResolvedValue({
        talks: new Set(['t1']),
        speakers: new Set(),
    })
    readTalkIdsWithVotes.mockResolvedValue(new Set())
})

describe('prepareImport', () => {
    it('plans the import of a valid file', async () => {
        await expect(prepare({ t1: talk }, { s1: speaker })).resolves.toEqual({
            talks: { added: 0, updated: 1 },
            speakers: { added: 1, updated: 0 },
            missingSpeakers: 0,
            talksWithFormerVotes: 0,
            speakersWithoutPhoto: false,
        })
        expect(writeEventData).not.toHaveBeenCalled()
    })

    it.each([
        ['no talk', {}, /talks object/],
        ['a talk without title', { t1: { id: 't1' } }, /talk titles/],
        [
            'a title that is not text',
            { t1: { id: 't1', title: 42 } },
            /talk titles/,
        ],
        ['a talk without id', { t1: { title: 'Talk' } }, /talk IDs/],
        [
            'an unreadable date',
            { t1: { ...talk, startTime: 'tomorrow' } },
            /start or end times/,
        ],
        [
            'speakers not in a list',
            { t1: { ...talk, speakers: 's1' } },
            /speak/,
        ],
        ['speakers set to 0', { t1: { ...talk, speakers: 0 } }, /speak/],
        ['tags set to false', { t1: { ...talk, tags: false } }, /talk tags/],
        ['tags set to 0', { t1: { ...talk, tags: 0 } }, /talk tags/],
        [
            'a track set to false',
            { t1: { ...talk, trackTitle: false } },
            /track titles/,
        ],
        [
            'a date set to 0',
            { t1: { ...talk, startTime: 0 } },
            /start or end times/,
        ],
    ])('refuses a file with %s', async (_, sessions, message) => {
        const errors = await errorsOf(prepare(sessions))

        expect(errors).toHaveLength(1)
        expect(errors[0]).toMatch(message)
        expect(writeEventData).not.toHaveBeenCalled()
    })

    it('accepts blank fields', async () => {
        const blank = { trackTitle: '', tags: '', speakers: null, endTime: '' }

        await expect(
            prepare({ t1: { ...talk, ...blank } })
        ).resolves.toMatchObject({ talks: { added: 0, updated: 1 } })
    })

    it('accepts a file with speakers only', async () => {
        await expect(
            prepareImport('proj1', { speakers: { s1: speaker } } as never)
        ).resolves.toMatchObject({
            talks: { added: 0, updated: 0 },
            speakers: { added: 1, updated: 0 },
        })
    })

    it('checks the speakers of a file without talks', async () => {
        const errors = await errorsOf(prepare({}, { s1: { id: 's1' } }))

        expect(errors).toHaveLength(1)
        expect(errors[0]).toMatch(/speaker names/)
    })

    it.each([undefined, 'photo.jpg', 42, ['https://a.b/c.png']])(
        'only warns about a speaker with the photo %j',
        async (photoUrl) => {
            const plan = await prepare(
                { t1: talk },
                { s1: { id: 's1', name: 'Jane', photoUrl } }
            )

            expect(plan.speakersWithoutPhoto).toBe(true)
        }
    )
})

describe('importIntoEvent', () => {
    // Runs the thunks, as the store does
    const newDispatch = () => {
        const dispatch = vi.fn((action: unknown): unknown =>
            typeof action === 'function' ? action(dispatch) : action
        )
        return dispatch
    }
    const run = async (dispatch = newDispatch()) => {
        const result = importIntoEvent('proj1', { sessions: { t1: talk } })(
            dispatch as unknown as AppDispatch,
            () => ({}) as RootState,
            undefined
        )
        const outcome = await result.catch((error) => error)
        return {
            outcome,
            dispatched: dispatch.mock.calls
                .flat()
                .filter((action) => typeof action === 'string'),
        }
    }

    it('refreshes the talks and speakers after the import', async () => {
        const summary = { talkCount: 1, speakerCount: 0 }
        writeEventData.mockResolvedValue(summary)

        const { outcome, dispatched } = await run()

        expect(outcome).toBe(summary)
        expect(dispatched).toEqual(['getTalks', 'getSpeakers'])
    })

    it('also refreshes them when the import stopped midway', async () => {
        const interruption = new Error('interrupted')
        writeEventData.mockRejectedValue(interruption)

        const { outcome, dispatched } = await run()

        expect(outcome).toBe(interruption)
        expect(dispatched).toEqual(['getTalks', 'getSpeakers'])
    })

    it('waits for the previous import, even one that fails', async () => {
        let failPrevious = (_: Error) => {}
        writeEventData.mockReturnValueOnce(
            new Promise((_, reject) => {
                failPrevious = reject
            })
        )
        writeEventData.mockResolvedValueOnce('second')

        const first = run()
        const second = run()
        await vi.waitFor(() => expect(writeEventData).toHaveBeenCalled())
        await new Promise((resolve) => setTimeout(resolve))
        expect(writeEventData).toHaveBeenCalledTimes(1)

        failPrevious(new Error('interrupted'))
        await first
        expect((await second).outcome).toBe('second')
    })

    it('keeps the outcome of the import when the refresh fails', async () => {
        const summary = { talkCount: 1, speakerCount: 0 }
        writeEventData.mockResolvedValue(summary)
        const failingRefresh = vi.fn((action: unknown) => {
            if (typeof action === 'string') throw new TypeError('not ready')
            return (action as (dispatch: unknown) => unknown)(failingRefresh)
        })

        const { outcome } = await run(failingRefresh)

        expect(outcome).toBe(summary)
    })
})
