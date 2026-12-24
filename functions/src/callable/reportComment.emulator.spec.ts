import { randomUUID } from 'node:crypto'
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
    REPORT_WINDOW_MS,
} from '../commentReports/reportLimits'
import { reportComment } from './reportComment'

// The limits rely on real transactions: runs on the Firestore emulator, as the
// root `npm test` does. A Firebase project of its own, as other specs clear
// theirs while this runs.
const isEmulatorRunning = !!process.env.FIRESTORE_EMULATOR_HOST

const emails: Record<string, string> = {
    owner: 'owner@example.com',
    member: 'member@example.com',
}
const getUsers = async (identifiers: { uid: string }[]) => ({
    users: identifiers
        .filter(({ uid }) => emails[uid])
        .map(({ uid }) => ({ uid, email: emails[uid], emailVerified: true })),
    notFound: [],
})

describe.runIf(isEmulatorRunning)('reportComment', () => {
    const mailgun = vi.fn()
    let projectId: string

    const event = () => admin.firestore().collection('projects').doc(projectId)

    const addComment = (id: string, fields: Record<string, unknown> = {}) =>
        event()
            .collection('userVotes')
            .doc(id)
            .set({
                projectId,
                talkId: 'talk1',
                voteItemId: 'item1',
                userId: 'author',
                status: 'active',
                text: `Comment ${id}`,
                ...fields,
            })

    const report = (
        uid: string | null = 'reporter',
        data: unknown = { projectId, voteId: 'c1' }
    ) =>
        reportComment.run({
            data,
            auth: uid ? { uid, token: {} } : undefined,
        } as never)

    const recipients = (): string[] =>
        mailgun.mock.calls.flatMap(([, init]) => init.body.getAll('to'))

    beforeAll(() => {
        admin.initializeApp({ projectId: 'demo-report-comment-spec' })
        Object.defineProperty(admin, 'auth', {
            get: () => () => ({ getUsers }),
            configurable: true,
        })
    })

    afterAll(() => admin.app().delete())

    beforeEach(async () => {
        vi.stubEnv('APP_ENV', 'test')
        vi.stubEnv('APP_URL', 'https://app.test')
        vi.stubEnv('MAILGUN_DOMAIN', 'mg.test')
        vi.stubEnv('MAILGUN_KEY', 'key')
        vi.stubEnv('MAILGUN_API', 'https://mailgun.test')
        mailgun.mockReset().mockImplementation(async () => new Response('ok'))
        vi.stubGlobal('fetch', mailgun)
        vi.spyOn(console, 'info').mockReset()
        vi.spyOn(console, 'error').mockReset()

        projectId = randomUUID()
        await event().set({
            name: 'DevFest',
            owner: 'owner',
            members: ['owner', 'member'],
            setupType: 'openfeedbackv1',
        })
        await event().collection('talks').doc('talk1').set({ title: 'Talk 1' })
        await addComment('c1', { text: 'Rude <b>words</b>' })
    })

    it('sends each member an email of their own with the stored comment', async () => {
        await expect(
            report('reporter', {
                projectId,
                voteId: 'c1',
                text: 'From the client',
                to: 'victim@example.com',
            })
        ).resolves.toEqual({ status: 'sent' })

        expect(mailgun).toHaveBeenCalledTimes(2)
        for (const [, init] of mailgun.mock.calls) {
            expect(init.body.getAll('to')).toHaveLength(1)
            expect(init.body.get('html')).toContain(
                'Rude &lt;b&gt;words&lt;/b&gt;'
            )
            expect(init.body.get('html')).toContain('Talk 1')
            expect(init.body.get('html')).not.toContain('From the client')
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
        const output = JSON.stringify([
            result,
            vi.mocked(console.info).mock.calls,
            vi.mocked(console.error).mock.calls,
        ])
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
        ['a path as event', () => ({ projectId: 'a/b/c', voteId: 'c1' })],
        ['a path as comment', () => ({ projectId, voteId: 'c1/x/y' })],
        ['no comment', () => ({ projectId })],
        ['an object as comment', () => ({ projectId, voteId: { id: 'c1' } })],
    ])('refuses %s', async (_, getData) => {
        await expect(report('reporter', getData())).rejects.toMatchObject({
            code: 'invalid-argument',
        })
        expect(mailgun).not.toHaveBeenCalled()
    })

    it.each([
        ['deleted', { status: 'deleted' }],
        ['hidden', { status: 'hidden' }],
        ['empty', { text: ' ' }],
        ['an up-vote', { voteType: 'textPlus' }],
        ['a boolean vote', { text: null }],
        ['of another event', { projectId: 'other' }],
        ['on an unknown talk', { talkId: 'talk2' }],
        ['on a talk path', { talkId: 'talk1/x/y' }],
    ])('sends nothing for a comment that is %s', async (_, fields) => {
        await addComment('c1', fields)

        await expect(report()).rejects.toMatchObject({ code: 'not-found' })
        expect(mailgun).not.toHaveBeenCalled()
        expect(await event().listCollections()).toHaveLength(2)
    })

    it.each([
        ['comment', () => ({ projectId, voteId: 'unknown' })],
        ['event', () => ({ projectId: 'unknown', voteId: 'c1' })],
    ])('sends nothing for an unknown %s', async (_, getData) => {
        await expect(report('reporter', getData())).rejects.toMatchObject({
            code: 'not-found',
        })
        expect(mailgun).not.toHaveBeenCalled()
    })

    it('names the talk by its id when the event keeps its talks elsewhere', async () => {
        await event().update({ setupType: 'jsonurl' })
        await addComment('c1', { talkId: 42 })

        await expect(report()).resolves.toEqual({ status: 'sent' })
        expect(mailgun.mock.calls[0][1].body.get('html')).toContain('<b>42</b>')
    })

    it('refuses the report of the author', async () => {
        await expect(report('author')).rejects.toMatchObject({
            code: 'failed-precondition',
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
        const results = await Promise.all(
            Array.from({ length: MAX_NOTIFICATIONS_PER_COMMENT + 3 }, (_, i) =>
                report(`user${i}`)
            )
        )

        expect(results.every(({ status }) => status === 'sent')).toBe(true)
        expect(mailgun).toHaveBeenCalledTimes(MAX_NOTIFICATIONS_PER_COMMENT * 2)
        const reporters = event().collection('commentReports/c1/reporters')
        expect((await reporters.get()).size).toBe(results.length)
    }, 20_000)

    it('stops the emails at the event limit, until the window has passed', async () => {
        const now = Date.now()
        const limit = event().collection('commentReportLimits').doc('event')
        await limit.set({
            notifiedAt: Array(MAX_NOTIFICATIONS_PER_EVENT).fill(now - 1000),
        })

        await expect(report()).rejects.toMatchObject({
            code: 'resource-exhausted',
        })
        expect(mailgun).not.toHaveBeenCalled()

        await limit.set({
            notifiedAt: Array(MAX_NOTIFICATIONS_PER_EVENT).fill(
                now - REPORT_WINDOW_MS
            ),
        })
        // The refused report was not recorded
        await expect(report()).resolves.toEqual({ status: 'sent' })
        expect((await limit.get()).data()?.notifiedAt).toHaveLength(1)
    })

    it('lets the user retry when no email went out', async () => {
        mailgun.mockRejectedValue(new Error('network down'))
        await expect(report()).rejects.toMatchObject({ code: 'unavailable' })

        mailgun.mockImplementation(async () => new Response('ok'))
        await expect(report()).resolves.toEqual({ status: 'sent' })
        const limit = await event()
            .collection('commentReportLimits')
            .doc('event')
            .get()
        expect(limit.data()?.notifiedAt).toHaveLength(1)
    })

    it('fails when nobody can be reached', async () => {
        await event().update({ owner: 'phoneOnly', members: [] })

        await expect(report()).rejects.toMatchObject({ code: 'unavailable' })
    })
})
