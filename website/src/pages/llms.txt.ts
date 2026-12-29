import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { apiReferenceSection } from '../api/apiReference.ts'
import { getLegalPages } from '../config/legal.ts'
import { docsGroups } from '../config/sidebar.ts'
import { DEMO_PATH, GITHUB_URL, SITE_URL } from '../config/site.ts'

// See https://llmstxt.org. In English only, as the links it gives.

const link = (title: string, path: string, description?: string) =>
    `- [${title}](${SITE_URL}${path})${description ? `: ${description}` : ''}`

export const GET: APIRoute = async () => {
    const pages = new Map(
        (await getCollection('docs')).map((page) => [page.id, page.data])
    )
    const docs = docsGroups.map(({ label, slugs }) => {
        const links = slugs.map((slug) => {
            const page = pages.get(slug)
            if (!page) {
                throw new Error(`No page for ${slug}, in the sidebar`)
            }
            return link(page.title, `/${slug}/`, page.description)
        })
        return `## Documentation: ${label}\n\n${links.join('\n')}`
    })
    const legal = (await getLegalPages())
        .filter(({ locale }) => locale === 'en')
        .map(({ slug, entry: { data } }) =>
            link(data.title, `/legal/${slug}/`, data.description)
        )

    const sections = [
        '# OpenFeedback',
        '> OpenFeedback collects the feedback of attendees on the talks of an event (conference, meetup, training). They vote and comment from their browser, without an account. It is free, open source (AGPL-3.0) and runs on Firebase.',
        `- An event is at \`${SITE_URL}/<event id>\`, a talk at \`${SITE_URL}/<event id>/<yyyy-MM-dd>/<talk id>\`. These pages need JavaScript.
- In the code and in the API, an event is also called a project.
- Organizers manage their events in the admin, at \`${SITE_URL}/admin/\`.
- The votes, and the comments unless the organizers keep them private, are public for whoever has the link of the event.`,
        ...docs,
        apiReferenceSection('API'),
        `## Other pages\n\n${[
            link('Home page', '/', 'features and frequent questions'),
            link('Demo event', DEMO_PATH),
            link('Contact', '/contact/'),
            ...legal,
            `- [Source code](${GITHUB_URL})`,
        ].join('\n')}`,
    ]
    return new Response(
        `${sections.map((part) => part.trim()).join('\n\n')}\n`,
        {
            headers: { 'content-type': 'text/plain; charset=utf-8' },
        }
    )
}
