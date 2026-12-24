import { describe, expect, it } from 'vitest'
import type { Project } from '../types/Project'
import { generateCommentReportEmail } from './generateCommentReportEmail'
import type { ReportedComment } from './getReportedComment'

const render = (
    comment: Partial<ReportedComment> = {},
    project: Partial<Project> = {}
) =>
    generateCommentReportEmail(
        { id: 'p1', name: 'DevFest', owner: 'o', members: [], ...project },
        {
            voteId: 'v1',
            text: 'Rude words',
            authorId: 'author',
            talkId: 't1',
            talkTitle: 'My talk',
            talkStartTime: '2026-06-28T09:00:00+02:00',
            ...comment,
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
        expect(html).toContain('<b>My talk</b>')
        expect(html).toContain('href="https://app.test/p1/2026-06-28/t1"')
        expect(html).toContain(
            'href="https://app.test/admin/event/p1/moderation/"'
        )
        expect(hideRecipientsInLogs).toBe(true)
    })

    it('escapes everything the users wrote', () => {
        const attack = `"><img src=x onerror=alert('1')>&`
        const { html } = render(
            { text: attack, talkTitle: attack, talkId: attack },
            { name: attack }
        )

        expect(html).not.toContain('<img src=x')
        expect(html).not.toContain("alert('1')")
        expect(
            html.split(
                '&quot;&gt;&lt;img src=x onerror=alert(&#39;1&#39;)&gt;&amp;'
            )
        ).toHaveLength(4)
    })

    it('leaves placeholders and replacement patterns of a comment as text', () => {
        const { html } = render({ text: '{talkUrl} {projectName} $& $1' })

        expect(html).toContain('{talkUrl} {projectName} $&amp; $1')
    })

    it('keeps the subject on one line', () => {
        const { subject } = render({}, { name: 'A\r\nBcc: x@example.com' })

        expect(subject).not.toMatch(/[\r\n]/)
    })

    // Zero-width joiners make the second one a single character on screen
    it.each(['é', 'e\u200d'])('shortens a huge comment of %j', (characters) => {
        const { html } = render({ text: characters.repeat(100_000) })

        expect(html.length).toBeLessThan(20_000)
    })

    it('accepts an event without a name', () => {
        const { subject, html } = render({}, { name: undefined })

        expect(subject).not.toContain('undefined')
        expect(html).not.toContain('undefined')
    })

    it.each([undefined, 'tomorrow'])(
        'links to a talk without a day for the start time %j',
        (talkStartTime) => {
            expect(render({ talkStartTime }).html).toContain(
                'href="https://app.test/p1/0/t1"'
            )
        }
    )
})
