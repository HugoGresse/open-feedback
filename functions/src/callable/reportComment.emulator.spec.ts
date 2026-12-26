import { randomUUID } from 'node:crypto'
import { inspect } from 'node:util'
import * as admin from 'firebase-admin'
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest'
import {
    MAX_NOTIFICATIONS_PER_COMMENT,
    MAX_NOTIFICATIONS_PER_EVENT,
    MAX_NOTIFICATIONS_PER_MEMBER,
    MAX_NOTIFICATIONS_PER_REPORTER,
    REPORT_WINDOW_MS,
} from '../commentReports/reportLimits'
import { generateCommentReportEmail } from '../commentReports/generateCommentReportEmail'
import { reportComment } from './reportComment'

vi.mock('../commentReports/generateCommentReportEmail', { spy: true })

// The limits rely on real transactions: runs on the Firestore emulator, as the
// root `npm test` does. A Firebase project of its own, as other specs clear
// theirs while this runs.
const isEmulatorRunning = !!process.env.FIRESTORE_EMULATOR_HOST

// The uids of an event hold its id: the limits of the users are global
const getUsers = async (identifiers: { uid: string }[]) => ({
    users: identifiers
        .filter(({ uid }) => /^(owner|member)-/.test(uid))
        .map(({ uid }) => ({
            uid,
            email: `${uid.split('-')[0]}@example.com`,
            emailVerified: true,
        })),
    notFound: [],
})

describe.runIf(isEmulatorRunning)('reportComment', () => {
    const mailgun = vi.fn()
    let projectId: string

    const event = () => admin.firestore().collection('projects').doc(projectId)
    const eventLimit = () =>
        event().collection('commentReportLimits').doc('event')
    const memberLimit = (name: string) =>
        admin
            .firestore()
            .collection('commentReportMemberLimits')
            .doc(uidOf(name))

    const reporterLimit = () =>
        admin
            .firestore()
            .collection('commentReportReporterLimits')
            .doc(uidOf('reporter'))

    /** As aggregated for the voters, an empty object once hidden or deleted. */
    const setComment = (
        id: string,
        comment: Record<string, unknown>,
        { talkId = 'talk1', voteItemId = 'comments' } = {}
    ) =>
        event()
            .collection('sessionVotes')
            .doc(talkId)
            .set({ [voteItemId]: { [id]: comment } }, { merge: true })

    const moveComment = async (voteItemId: string) => {
        await setComment('c1', {})
        await setComment('c1', { text: 'Hi' }, { voteItemId })
    }

    const uidOf = (name: string) => `${name}-${projectId}`

    const report = (
        name: string | null = 'reporter',
        data: unknown = { projectId, talkId: 'talk1', voteId: 'c1' }
    ) =>
        reportComment.run({
            data,
            auth: name ? { uid: uidOf(name), token: {} } : undefined,
        } as never)

    const sentHtml = (): string[] =>
        mailgun.mock.calls.map(([, init]) => init.body.get('html'))

    const recipients = (): string[] =>
        mailgun.mock.calls.flatMap(([, init]) => init.body.getAll('to'))

    beforeAll(() => {
        admin.initializeApp({ projectId: 'demo-report-comment-spec' })
        Object.defineProperty(admin, 'auth', {
            get: () => () => ({ getUsers }),
            configurable: true,
        })
    })

    afterAll(async () => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
        await admin.app().delete()
    })

    beforeEach(async () => {
        vi.stubEnv('APP_ENV', 'test')
        vi.stubEnv('APP_URL', 'https://app.test')
        vi.stubEnv('MAILGUN_DOMAIN', 'mg.test')
        vi.stubEnv('MAILGUN_KEY', 'key')
        vi.stubEnv('MAILGUN_API', 'https://mailgun.test')
        mailgun.mockReset().mockImplementation(async () => new Response('ok'))
        vi.stubGlobal('fetch', mailgun)
        for (const method of ['info', 'warn', 'error'] as const) {
            vi.spyOn(console, method)
                .mockReset()
                .mockImplementation(() => undefined)
        }

        projectId = randomUUID()
        await event().set({
            name: 'DevFest',
            owner: `owner-${projectId}`,
            members: [`owner-${projectId}`, `member-${projectId}`],
            setupType: 'openfeedbackv1',
            voteItems: [
                { id: 'fun', type: 'boolean' },
                { id: 'comments', type: 'text' },
            ],
        })
        await event()
            .collection('talks')
            .doc('talk1')
            .set({ title: 'Talk 1', speakers: ['ada', 'deleted', 'a/b/c'] })
        await event().collection('speakers').doc('ada').set({ name: 'Ada' })
        await event()
            .collection('speakers')
            .doc('a/b/c')
            .set({ name: 'From another document' })
        await setComment('c1', {
            text: 'Rude <b>words</b>',
            userId: uidOf('author'),
        })
    })

    it('sends each member an email of their own with the stored comment', async () => {
        await expect(
            report('reporter', {
                projectId,
                talkId: 'talk1',
                voteId: 'c1',
                text: 'From the client',
                to: 'victim@example.com',
            })
        ).resolves.toEqual({ status: 'sent' })

        expect(mailgun).toHaveBeenCalledTimes(2)
        for (const [, init] of mailgun.mock.calls) {
            expect(init.body.getAll('to')).toHaveLength(1)
        }
        for (const html of sentHtml()) {
            expect(html).toContain('Rude &lt;b&gt;words&lt;/b&gt;')
            expect(html).toContain('<b>Talk 1</b></a> by Ada:')
            expect(html).not.toContain('From the client')
        }
        expect(recipients().sort()).toEqual([
            'member@example.com',
            'owner@example.com',
        ])
    })

    it('never logs nor returns the addresses, even when an email fails', async () => {
        mailgun.mockImplementationOnce(
            async () =>
                new Response('owner@example.com is invalid', { status: 400 })
        )

        const result = await report()

        expect(mailgun).toHaveBeenCalledTimes(2)
        // Not JSON, which leaves out the message of an Error
        const output = inspect(
            [
                result,
                vi.mocked(console.info).mock.calls,
                vi.mocked(console.warn).mock.calls,
                vi.mocked(console.error).mock.calls,
            ],
            { depth: null }
        )
        expect(result).toEqual({ status: 'sent' })
        expect(output).toContain('Mailgun answered 400')
        expect(output).not.toContain('@example.com')
    })

    it('refuses unauthenticated calls', async () => {
        await expect(report(null)).rejects.toMatchObject({
            code: 'unauthenticated',
        })
        expect(mailgun).not.toHaveBeenCalled()
    })

    it.each([
        ['no data', () => null],
        ['no comment', () => ({ projectId, talkId: 'talk1' })],
        [
            'a path as event',
            () => ({ projectId: 'a/b/c', talkId: 'talk1', voteId: 'c1' }),
        ],
        [
            'a path as talk',
            () => ({ projectId, talkId: 'talk1/x/y', voteId: 'c1' }),
        ],
        [
            'a path as comment',
            () => ({ projectId, talkId: 'talk1', voteId: 'c1/x/y' }),
        ],
        [
            'an object as comment',
            () => ({ projectId, talkId: 'talk1', voteId: { id: 'c1' } }),
        ],
    ])('refuses %s', async (_, getData) => {
        await expect(report('reporter', getData())).rejects.toMatchObject({
            code: 'invalid-argument',
        })
        expect(mailgun).not.toHaveBeenCalled()
    })

    it.each([
        ['hidden or deleted', 'talk1', () => setComment('c1', {})],
        [
            'in a vote item the event no longer has',
            'talk1',
            () => moveComment('removed'),
        ],
        [
            'in a vote item that no longer takes comments',
            'talk1',
            () => moveComment('fun'),
        ],
        [
            'on an unknown talk',
            'talk2',
            () => setComment('c1', { text: 'Hi' }, { talkId: 'talk2' }),
        ],
        ['on another talk', 'talk3', async () => undefined],
    ])('sends nothing for a comment %s', async (_, talkId, arrange) => {
        await arrange()

        await expect(
            report('reporter', { projectId, talkId, voteId: 'c1' })
        ).rejects.toMatchObject({ code: 'not-found' })
        expect(mailgun).not.toHaveBeenCalled()
        expect(await event().listCollections()).toHaveLength(3)
    })

    it.each([
        [
            'comment',
            () => ({ projectId, talkId: 'talk1', voteId: 'constructor' }),
        ],
        [
            'event',
            () => ({ projectId: 'unknown', talkId: 'talk1', voteId: 'c1' }),
        ],
    ])('sends nothing for an unknown %s', async (_, getData) => {
        await expect(report('reporter', getData())).rejects.toMatchObject({
            code: 'not-found',
        })
        expect(mailgun).not.toHaveBeenCalled()
    })

    it('sends nothing for a private comment, which voters do not see', async () => {
        await event().update({ privateComments: true })
        await setComment('c1', {})
        await event()
            .collection('privateSessionVotes')
            .doc('talk1')
            .set({ comments: { c1: { text: 'Hi', userId: 'author' } } })

        await expect(report()).rejects.toMatchObject({ code: 'not-found' })
        expect(mailgun).not.toHaveBeenCalled()
    })

    it('reports what the voters see, whatever the author does to the vote', async () => {
        await event()
            .collection('userVotes')
            .doc('c1')
            .set({
                text: 'Great talk',
                userId: uidOf('reporter'),
                projectId: 'other',
            })

        await expect(report()).resolves.toEqual({ status: 'sent' })
        expect(sentHtml()[0]).toContain('Rude')
    })

    describe('when the event keeps its talks elsewhere', () => {
        const jsonUrl = 'https://devfest.test/data.json'
        const getData = vi.fn()

        beforeEach(async () => {
            getData.mockReset()
            vi.stubGlobal('fetch', (url: string, init: unknown) =>
                url === jsonUrl ? getData() : mailgun(url, init)
            )
            await event().update({ setupType: 'jsonurl', config: { jsonUrl } })
            await setComment('c2', { text: 'Hi' }, { talkId: '42' })
        })

        const reportThere = () =>
            report('reporter', { projectId, talkId: '42', voteId: 'c2' })

        it('names the talk and its speakers', async () => {
            getData.mockResolvedValue(
                Response.json({
                    sessions: {
                        42: { id: 42, title: 'Far talk', speakers: ['1'] },
                    },
                    speakers: { 1: { id: 1, name: 'Grace' } },
                })
            )

            await expect(reportThere()).resolves.toEqual({ status: 'sent' })
            expect(sentHtml()[0]).toContain('<b>Far talk</b></a> by Grace:')
        })

        it('still sends the comment when they cannot be read', async () => {
            getData.mockRejectedValue(new Error('down'))

            await expect(reportThere()).resolves.toEqual({ status: 'sent' })
            expect(sentHtml()[0]).toContain('<b>42</b></a>:')
        })

        it('leaves the server of the organizer alone past the limits', async () => {
            await eventLimit().set({
                notifiedAt: Array(MAX_NOTIFICATIONS_PER_EVENT).fill(Date.now()),
            })

            await expect(reportThere()).rejects.toMatchObject({
                code: 'resource-exhausted',
            })
            expect(getData).not.toHaveBeenCalled()
        })
    })

    it('refuses the report of the author', async () => {
        await expect(report('author')).rejects.toMatchObject({
            code: 'permission-denied',
        })
        expect(mailgun).not.toHaveBeenCalled()
    })

    it('sends one report per user, even for parallel calls', async () => {
        const results = await Promise.all([report(), report(), report()])

        expect(results.map(({ status }) => status).sort()).toEqual([
            'alreadyReported',
            'alreadyReported',
            'sent',
        ])
        expect(mailgun).toHaveBeenCalledTimes(2)
    }, 20_000)

    it('stops the emails at the comment limit for parallel users', async () => {
        await Promise.allSettled(
            Array.from({ length: MAX_NOTIFICATIONS_PER_COMMENT + 3 }, (_, i) =>
                report(`user${i}`)
            )
        )
        expect(mailgun).toHaveBeenCalledTimes(MAX_NOTIFICATIONS_PER_COMMENT * 2)

        // The members know about the comment
        await expect(report('late')).resolves.toEqual({ status: 'sent' })
        expect(mailgun).toHaveBeenCalledTimes(MAX_NOTIFICATIONS_PER_COMMENT * 2)
    }, 20_000)

    describe('past the comment limit', () => {
        /** Reports whose emails are on their way, until the returned call. */
        const startReports = async (count: number) => {
            let fail = () => {}
            mailgun.mockClear().mockReturnValue(
                new Promise((_, reject) => {
                    fail = () => reject(new Error('network down'))
                })
            )
            const results = Promise.allSettled(
                Array.from({ length: count }, (_, i) => report(`user${i}`))
            )
            await vi.waitFor(
                () => expect(mailgun).toHaveBeenCalledTimes(count * 2),
                { timeout: 10_000 }
            )
            return () => {
                fail()
                return results
            }
        }

        it('says sent when an email went out, whatever the others do', async () => {
            await report('first')

            for (const user of ['late', 'later']) {
                const failReports = await startReports(
                    MAX_NOTIFICATIONS_PER_COMMENT - 1
                )
                await expect(report(user)).resolves.toEqual({ status: 'sent' })
                await failReports()
            }
        }, 20_000)

        it('does not say sent when no email went out', async () => {
            const failReports = await startReports(
                MAX_NOTIFICATIONS_PER_COMMENT
            )
            await expect(report('late')).rejects.toMatchObject({
                code: 'resource-exhausted',
            })
            await failReports()
        }, 20_000)
    })

    it('takes an edited comment for a new one', async () => {
        await report()
        await setComment('c1', {
            text: 'Even worse',
            userId: uidOf('author'),
        })

        await expect(report()).resolves.toEqual({ status: 'sent' })
        expect(sentHtml().at(-1)).toContain('Even worse')
        await expect(report()).resolves.toEqual({ status: 'alreadyReported' })
    })

    it('limits the reports of one user, not those of the others', async () => {
        const comments = Array.from(
            { length: MAX_NOTIFICATIONS_PER_REPORTER + 1 },
            (_, i) => ({ projectId, talkId: 'talk1', voteId: `many${i}` })
        )
        for (const { voteId } of comments) {
            await setComment(voteId, { text: voteId })
        }
        for (const comment of comments.slice(0, -1)) {
            await expect(report('reporter', comment)).resolves.toEqual({
                status: 'sent',
            })
        }

        const [last] = comments.slice(-1)
        await expect(report('reporter', last)).resolves.toEqual({
            status: 'quotaReached',
        })
        // On another event too, and without any email
        const otherEvent = event().parent.doc(`${projectId}-other`)
        await otherEvent.set((await event().get()).data() ?? {})
        for (const name of ['talks', 'sessionVotes']) {
            const { docs } = await event().collection(name).get()
            for (const { id, ref } of docs) {
                await otherEvent
                    .collection(name)
                    .doc(id)
                    .set((await ref.get()).data() ?? {})
            }
        }
        await expect(
            report('reporter', { ...last, projectId: otherEvent.id })
        ).resolves.toEqual({ status: 'quotaReached' })
        expect(mailgun).toHaveBeenCalledTimes(
            MAX_NOTIFICATIONS_PER_REPORTER * 2
        )
        await expect(report('someone', last)).resolves.toEqual({
            status: 'sent',
        })
    }, 20_000)

    it('stops the emails at the event limit, until the window has passed', async () => {
        const now = Date.now()
        await eventLimit().set({
            notifiedAt: Array(MAX_NOTIFICATIONS_PER_EVENT).fill(now - 1000),
        })

        await expect(report()).rejects.toMatchObject({
            code: 'resource-exhausted',
        })
        expect(mailgun).not.toHaveBeenCalled()

        await eventLimit().set({
            notifiedAt: Array(MAX_NOTIFICATIONS_PER_EVENT).fill(
                now - REPORT_WINDOW_MS
            ),
        })
        // The refused report was not recorded
        await expect(report()).resolves.toEqual({ status: 'sent' })
        expect((await eventLimit().get()).data()?.notifiedAt).toHaveLength(1)
    })

    it('leaves out a member who got too many emails from any event', async () => {
        const full = {
            notifiedAt: Array(MAX_NOTIFICATIONS_PER_MEMBER).fill(Date.now()),
        }
        await memberLimit('owner').set(full)
        await expect(report('first')).resolves.toEqual({ status: 'sent' })
        expect(recipients()).toEqual(['member@example.com'])
        // Not counted, so the window passes
        expect((await memberLimit('owner').get()).data()).toEqual(full)

        await memberLimit('member').set(full)
        await expect(report('second')).rejects.toMatchObject({
            code: 'resource-exhausted',
        })
        expect(mailgun).toHaveBeenCalledTimes(1)
    })

    it('lets the user retry when no email went out', async () => {
        mailgun.mockRejectedValue(new Error('network down'))
        await expect(report()).rejects.toMatchObject({ code: 'unavailable' })

        mailgun.mockImplementation(async () => new Response('ok'))
        await expect(report()).resolves.toEqual({ status: 'sent' })
        // The failed attempt does not count
        for (const limit of [
            eventLimit(),
            memberLimit('owner'),
            reporterLimit(),
        ]) {
            expect((await limit.get()).data()?.notifiedAt).toHaveLength(1)
        }
    })

    it('does not count a report whose email could not be made', async () => {
        vi.mocked(generateCommentReportEmail).mockImplementationOnce(() => {
            throw new Error('unexpected value')
        })
        await expect(report()).rejects.toMatchObject({ code: 'unavailable' })
        expect((await reporterLimit().get()).data()?.notifiedAt).toEqual([])

        await expect(report()).resolves.toEqual({ status: 'sent' })
    })

    it('keeps a sent report for good, not one interrupted before its emails', async () => {
        const fiveMinutesAgo = Date.now() - 5 * 60 * 1000
        await report()
        const [comment] = await event()
            .collection('commentReports')
            .listDocuments()
        const reporter = comment.collection('reporters').doc(uidOf('reporter'))

        await reporter.update({ reportedAt: fiveMinutesAgo })
        await expect(report()).resolves.toEqual({ status: 'alreadyReported' })

        // As left by a call that is still running, then by an interrupted one
        await reporter.update({ isSent: false, reportedAt: Date.now() })
        await expect(report()).resolves.toEqual({ status: 'alreadyReported' })
        await reporter.update({ reportedAt: fiveMinutesAgo })
        await expect(report()).resolves.toEqual({ status: 'sent' })
        expect(mailgun).toHaveBeenCalledTimes(4)
    })

    it('says sent when only the record of it fails', async () => {
        // The event is deleted while the emails go out
        mailgun.mockImplementation(async () => {
            await admin.firestore().recursiveDelete(event())
            return new Response('ok')
        })

        await expect(report()).resolves.toEqual({ status: 'sent' })
        expect(console.error).toHaveBeenCalled()
    })

    it.each(['MAILGUN_KEY', 'APP_URL'])(
        'fails for good without the %s setting',
        async (name) => {
            vi.stubEnv(name, undefined)

            await expect(report()).rejects.toMatchObject({
                code: 'failed-precondition',
            })
            expect(await event().listCollections()).toHaveLength(3)
        }
    )

    it('fails when nobody can be reached', async () => {
        await event().update({ owner: 'phone', members: [] })

        await expect(report()).rejects.toMatchObject({
            code: 'failed-precondition',
        })
    })
})
