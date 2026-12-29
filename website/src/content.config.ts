import { readFileSync } from 'node:fs'
import { docsLoader } from '@astrojs/starlight/loaders'
import { docsSchema } from '@astrojs/starlight/schema'
import { glob, type Loader } from 'astro/loaders'
import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { apiReference } from './api/apiReference.ts'
import { GITHUB_URL } from './config/site.ts'

const CONTRIBUTING = new URL('../../docs/CONTRIBUTING.md', import.meta.url)

/** Pages of the documentation written elsewhere, below their title. */
const generatedPages = () => [
    {
        id: 'help/api',
        title: 'API',
        description:
            'REST API of OpenFeedback: authentication, endpoints, errors and limits.',
        body: apiReference,
        editUrl: false,
        tableOfContents: { maxHeadingLevel: 4 },
    },
    {
        id: 'help/contributing',
        title: 'Contributing',
        description:
            'How to propose a change to OpenFeedback, run it on your computer and test it.',
        body: readFileSync(CONTRIBUTING, 'utf8').replace(/^# .*\n/, ''),
        editUrl: `${GITHUB_URL}/edit/main/docs/CONTRIBUTING.md`,
    },
]

/** The files of src/content/docs, and the generated pages. */
const docsWithGeneratedPages = (): Loader => {
    const files = docsLoader()
    return {
        name: 'docs-with-generated-pages',
        load: async (context) => {
            await files.load(context)
            for (const { id, body, ...data } of generatedPages()) {
                context.store.set({
                    id,
                    data: await context.parseData({ id, data }),
                    body,
                    // The path of a page of the documentation: Starlight adds
                    // its links to the titles only there.
                    rendered: await context.renderMarkdown(body, {
                        fileURL: new URL(
                            `content/docs/${id}.md`,
                            context.config.srcDir
                        ),
                    }),
                    digest: context.generateDigest(body),
                })
            }
        },
    }
}

export const collections = {
    docs: defineCollection({
        loader: docsWithGeneratedPages(),
        schema: docsSchema(),
    }),
    legal: defineCollection({
        loader: glob({ base: './src/content/legal', pattern: '**/*.md' }),
        schema: z.object({
            title: z.string(),
            description: z.string(),
            /** Not published before a review, see src/config/legal.ts. */
            draft: z.boolean().default(false),
        }),
    }),
}
