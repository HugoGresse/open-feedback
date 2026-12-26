import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReportedProject } from './getReportedComment'
import { getReportedTalk, TALK_DEADLINE_MS } from './getReportedTalk'

const fetchMock = vi.fn()

const event = (values: Partial<ReportedProject>): ReportedProject => ({
    id: 'p1',
    name: 'DevFest',
    owner: 'owner',
    members: [],
    ...values,
})

const answerJson = (body: unknown, status = 200) =>
    fetchMock.mockImplementation(async () => Response.json(body, { status }))

const nothing = { speakerNames: [] }

beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('getReportedTalk from a JSON URL', () => {
    const project = event({
        setupType: 'jsonurl',
        config: { jsonUrl: 'https://devfest.test/data.json' },
    })
    const read = (talkId: string) => getReportedTalk(project, talkId)

    it('reads the talk and its speakers with one request', async () => {
        answerJson({
            sessions: {
                a: {
                    id: 'talk1',
                    title: ' My talk ',
                    speakers: ['ada', 'unknown', 'bob'],
                    startTime: '2026-06-28T09:00:00+02:00',
                },
            },
            speakers: {
                ada: { id: 'ada', name: 'Ada' },
                bob: { name: 'Bob' },
            },
        })

        await expect(read('talk1')).resolves.toEqual({
            title: 'My talk',
            startTime: '2026-06-28T09:00:00+02:00',
            speakerNames: ['Ada', 'Bob'],
        })
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
            'https://devfest.test/data.json',
            { signal: expect.any(AbortSignal) }
        )
    })

    it('accepts numbers as ids, and a talk known by its key only', async () => {
        answerJson({
            sessions: {
                a: { id: 42, title: 'By id', speakers: [7] },
                b: { title: 'By key' },
            },
            speakers: [{ id: 7, name: 'Ada' }],
        })

        await expect(read('42')).resolves.toEqual({
            title: 'By id',
            speakerNames: ['Ada'],
        })
        await expect(read('b')).resolves.toMatchObject({ title: 'By key' })
    })

    it.each([
        ['an unknown talk', { sessions: { a: { id: 'a', title: 'A' } } }],
        ['no talks', {}],
        ['nothing', null],
        ['empty entries', { sessions: { talk1: null, b: null } }],
        [
            'values of another type',
            {
                sessions: { talk1: { title: { en: 'A' }, speakers: 'ada' } },
            },
        ],
    ])('finds nothing in a file with %s', async (_, body) => {
        answerJson(body)

        await expect(read('talk1')).resolves.toEqual(nothing)
    })

    it('does not take the built-in properties for a talk', async () => {
        answerJson({ sessions: {} })

        await expect(read('constructor')).resolves.toEqual(nothing)
    })

    it.each([
        ['is down', async () => Promise.reject(new Error('down'))],
        ['refuses', async () => new Response('no', { status: 403 })],
        ['has a page instead', async () => new Response('<html>')],
        [
            'never ends its answer',
            async () =>
                new Response(
                    new ReadableStream({
                        pull: (controller) =>
                            controller.enqueue(new Uint8Array(1024 * 1024)),
                    })
                ),
        ],
    ])('goes without the details when the server %s', async (_, answer) => {
        fetchMock.mockImplementation(answer)

        await expect(read('talk1')).resolves.toEqual(nothing)
        expect(console.warn).toHaveBeenCalled()
    })
})

describe('getReportedTalk past its deadline', () => {
    it('goes without the details', async () => {
        vi.resetModules()
        const setTimeout = vi.fn(async (_: number, value: unknown) => value)
        vi.doMock('node:timers/promises', () => ({ setTimeout }))
        const module = await import('./getReportedTalk')
        fetchMock.mockReturnValue(new Promise(() => undefined))

        await expect(
            module.getReportedTalk(
                event({
                    setupType: 'jsonurl',
                    config: { jsonUrl: 'https://x' },
                }),
                'talk1'
            )
        ).resolves.toEqual(nothing)
        expect(setTimeout.mock.calls[0][0]).toBe(TALK_DEADLINE_MS)
        vi.doUnmock('node:timers/promises')
    })
})

describe('getReportedTalk from Hoverboard', () => {
    const project = event({
        setupType: 'hoverboardv2',
        config: { projectId: 'devfest-site' },
    })
    const documents =
        'https://firestore.googleapis.com/v1/projects/devfest-site/databases/(default)/documents'

    // As the REST API of Firestore encodes them
    const text = (stringValue: string) => ({ stringValue })
    const answers: Record<string, unknown> = {
        [`${documents}/sessions/101`]: {
            fields: {
                title: text('My talk'),
                speakers: {
                    arrayValue: { values: [text('ada'), text('gone')] },
                },
                complexity: { integerValue: '3' },
            },
        },
        [`${documents}/sessions/102`]: {
            fields: { title: text('No speaker'), speakers: { arrayValue: {} } },
        },
        [`${documents}/sessions/103`]: {
            fields: {
                title: text('One speaker'),
                speakers: { arrayValue: { values: [text('ada')] } },
            },
        },
        [`${documents}/speakers/ada`]: { fields: { name: text('Ada') } },
    }

    beforeEach(() => {
        fetchMock.mockImplementation(async (url: string) =>
            url in answers
                ? Response.json(answers[url])
                : Response.json({ error: { code: 404 } }, { status: 404 })
        )
    })

    it('reads the title and the speakers in the other project', async () => {
        await expect(getReportedTalk(project, '103')).resolves.toEqual({
            title: 'One speaker',
            speakerNames: ['Ada'],
        })
        await expect(getReportedTalk(project, '102')).resolves.toEqual({
            title: 'No speaker',
            speakerNames: [],
        })
    })

    it('keeps the title and the other names when a speaker is missing', async () => {
        await expect(getReportedTalk(project, '101')).resolves.toEqual({
            title: 'My talk',
            speakerNames: ['Ada'],
        })
    })

    it('goes without the details of an unknown talk', async () => {
        await expect(getReportedTalk(project, '999')).resolves.toEqual(nothing)
    })
})
