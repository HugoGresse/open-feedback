import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../../../store'
import {
    importIntoEvent,
    InvalidEventDataError,
    prepareImport,
} from './importIntoEvent'

const { readExistingIds, writeEventData } = vi.hoisted(() => ({
    readExistingIds: vi.fn(),
    writeEventData: vi.fn(),
}))

vi.mock('./importEventData', () => ({ readExistingIds, writeEventData }))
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
})

describe('prepareImport', () => {
    it('plans the import of a valid file', async () => {
        await expect(prepare({ t1: talk }, { s1: speaker })).resolves.toEqual({
            talks: { added: 0, updated: 1 },
            speakers: { added: 1, updated: 0 },
            missingSpeakers: 0,
            warnings: [],
        })
        expect(writeEventData).not.toHaveBeenCalled()
    })

    it.each([
        ['no talk', {}, /talks object/],
        ['a talk without title', { t1: { id: 't1' } }, /talk titles/],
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
    ])('refuses a file with %s', async (_, sessions, message) => {
        const errors = await errorsOf(prepare(sessions))

        expect(errors).toHaveLength(1)
        expect(errors[0]).toMatch(message)
        expect(writeEventData).not.toHaveBeenCalled()
    })

    it('only warns about a speaker without photo', async () => {
        const plan = await prepare(
            { t1: talk },
            { s1: { id: 's1', name: 'Jane' } }
        )

        expect(plan.warnings).toEqual([
            expect.stringContaining('speaker photo urls'),
        ])
    })
})

describe('importIntoEvent', () => {
    const run = async () => {
        const dispatch = vi.fn()
        const result = importIntoEvent('proj1', { sessions: { t1: talk } })(
            dispatch as unknown as AppDispatch,
            () => ({}) as RootState,
            undefined
        )
        const outcome = await result.catch((error) => error)
        return { outcome, dispatched: dispatch.mock.calls.flat() }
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
})
