import { describe, expect, it } from 'vitest'
import type { Project } from '../types/Project'
import { generateCommentReportEmail } from './generateCommentReportEmail'
import type { ReportedComment } from './getReportedComment'
import type { ReportedTalk } from './getReportedTalk'

const render = ({
    comment,
    talk,
    project,
}: {
    comment?: Partial<ReportedComment>
    talk?: Partial<ReportedTalk>
    project?: Partial<Project>
} = {}) =>
    generateCommentReportEmail(
        { id: 'p1', name: 'DevFest', owner: 'o', members: [], ...project },
        {
            voteId: 'v1',
            text: 'Rude words',
            authorId: 'author',
            talkId: 't1',
            ...comment,
        },
        {
            title: 'My talk',
            startTime: '2026-06-28T09:00:00+02:00',
            speakerNames: ['Ada', 'Bob'],
            ...talk,
        },
        'https://app.test'
    )

describe('generateCommentReportEmail', () => {
    it('holds the event, the talk, the comment and their links', () => {
        const { subject, html, hideRecipientsInLogs } = render()

        expect(subject).toBe(
            '[OpenFeedback] A comment was reported on the event DevFest'
        )
        expect(html).toContain('Rude words')
        expect(html).toContain('<b>My talk</b></a> by Ada, Bob:')
        expect(html).toContain('href="https://app.test/p1/2026-06-28/t1"')
        expect(html).toContain(
            'href="https://app.test/admin/event/p1/moderation/"'
        )
        expect(hideRecipientsInLogs).toBe(true)
    })

    it('escapes everything the users wrote', () => {
        const attack = `"><img src=x onerror=alert('1')>&`
        const { html } = render({
            comment: { text: attack, talkId: attack },
            talk: { title: attack, speakerNames: [attack] },
            project: { name: attack },
        })

        expect(html).not.toContain('<img src=x')
        expect(html).not.toContain("alert('1')")
        expect(
            html.split(
                '&quot;&gt;&lt;img src=x onerror=alert(&#39;1&#39;)&gt;&amp;'
            )
        ).toHaveLength(5)
    })

    it('leaves placeholders and replacement patterns of a comment as text', () => {
        const { html } = render({
            comment: { text: '{talkUrl} {projectName} $& $1' },
        })

        expect(html).toContain('{talkUrl} {projectName} $&amp; $1')
    })

    it('keeps the subject on one line', () => {
        const { subject } = render({
            project: { name: 'A\r\nBcc: x@example.com' },
        })

        expect(subject).not.toMatch(/[\r\n]/)
    })

    // Zero-width joiners make the second one a single character on screen
    it.each(['é', 'e\u200d'])('shortens a huge comment of %j', (characters) => {
        const { html } = render({
            comment: { text: characters.repeat(100_000) },
            talk: { speakerNames: Array(20).fill(characters.repeat(10_000)) },
        })

        expect(html.length).toBeLessThan(20_000)
    })

    it.each([undefined, { length: 1000 }])(
        'accepts %j as event name',
        (name) => {
            const { subject, html } = render({
                project: { name: name as string | undefined },
            })

            expect(subject).not.toContain('undefined')
            expect(html).not.toContain('undefined')
        }
    )

    it('names the talk by its id without its details', () => {
        const { html } = render({
            talk: { title: undefined, speakerNames: [] },
        })

        expect(html).toContain('<b>t1</b></a>:')
    })

    it.each([undefined, 'tomorrow'])(
        'links to a talk without a day for the start time %j',
        (startTime) => {
            expect(render({ talk: { startTime } }).html).toContain(
                'href="https://app.test/p1/0/t1"'
            )
        }
    )
})
