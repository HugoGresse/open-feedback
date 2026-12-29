import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { RESERVED_EVENT_IDS } from '../../functions/src/helpers/reservedEventIds.ts'
import { ADMIN_PATH, DEMO_PATH, SITE_URL } from '../src/config/site.ts'
import firebase from '../../firebase.json' with { type: 'json' }
import openapi from '../src/data/openapi.json' with { type: 'json' }

// The website as it is deployed: run `npm run build` first.
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const { hosting } = firebase
const APP_PATHS = [ADMIN_PATH, DEMO_PATH]
// They have no page: an event with this id would still open.
const ASSET_FOLDERS = ['_astro', 'pagefind']

const read = (file: string) => readFileSync(join(DIST, file), 'utf8')
const files = readdirSync(DIST, { recursive: true, encoding: 'utf8' })
const pages = files.filter((file) => file.endsWith('.html'))
const llms = read('llms.txt')

const operations = Object.entries(openapi.paths).flatMap(([path, methods]) =>
    Object.keys(methods).map(
        (method) => `${method.toUpperCase()} ${path.replace(/(.)\/$/, '$1')}`
    )
)

const decode = (html: string) =>
    html
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&amp;', '&')

const idsOf = (html: string) =>
    new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id))

describe('paths', () => {
    const folders = readdirSync(DIST, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => name)
        .filter((name) => !ASSET_FOLDERS.includes(name))

    it('only takes event ids that are reserved', () => {
        expect(folders).not.toHaveLength(0)
        expect(
            folders.filter((name) => !RESERVED_EVENT_IDS.includes(name))
        ).toEqual([])
    })

    it.each(folders)('leaves %s to the website, and to crawlers', (folder) => {
        const app = hosting.rewrites.find(
            ({ destination }) => destination === '/app.html'
        )
        expect(app?.source).toMatch(new RegExp(`[(|]${folder}[|)]`))
        expect(read('robots.txt')).toContain(`Allow: /${folder}/\n`)
    })

    it('lets crawlers read the sitemap robots.txt announces', () => {
        expect(read('robots.txt')).toContain('Allow: /sitemap-*.xml$\n')
    })
})

describe('the API documentation', () => {
    it('has endpoints to check', () => {
        expect(operations.length).toBeGreaterThan(10)
    })

    it.each(operations)('has %s in llms.txt and in its page', (operation) => {
        expect(llms).toContain(`# ${operation}\n`)
        expect(decode(read('help/api/index.html'))).toContain(`>${operation}<`)
    })

    it.each([
        ['base URL', 'https://api.openfeedback.io'],
        ['authentication', 'x-api-key'],
        ['errors', '`409`'],
        ['pages', '`nextCursor`'],
    ])('says in llms.txt what the %s is', (_, text) => {
        expect(llms).toContain(text)
    })
})

describe('links', () => {
    const isServed = (path: string) =>
        APP_PATHS.includes(path) ||
        existsSync(join(DIST, path, path.endsWith('/') ? 'index.html' : '')) ||
        existsSync(join(DIST, '../../public', path))

    it.each(pages)('of %s lead somewhere', (page) => {
        const html = read(page)
        const own = `/${page.replace(/index\.html$/, '')}`
        const broken = [...html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)]
            .map(([, href]) => decode(href ?? '').replace(SITE_URL, ''))
            .filter((href) => /^[/#]/.test(href))
            .filter((href) => {
                const [path, hash] = href.split('#')
                const target = path || own
                if (!isServed(target)) {
                    return true
                }
                return (
                    !!hash &&
                    !APP_PATHS.includes(target) &&
                    !idsOf(read(join(target, 'index.html'))).has(hash)
                )
            })
        expect(broken).toEqual([])
    })

    it('of llms.txt lead somewhere', () => {
        const paths = [
            ...llms.matchAll(/\]\(https:\/\/openfeedback\.io([^)]*)\)/g),
        ].map(([, path]) => path ?? '')
        expect(paths.length).toBeGreaterThan(10)
        expect(paths.filter((path) => !isServed(path))).toEqual([])
    })
})

describe('content', () => {
    it('has no legal draft', () => {
        const drafts = [...pages.map(read), llms].filter((text) =>
            /TO COMPLETE|À COMPLÉTER/.test(text)
        )
        expect(drafts).toEqual([])
    })

    it('gives no personal email address', () => {
        // The legal notice has to give one, once it is published.
        const others = pages.filter((page) => !page.includes('legal/notice/'))
        const addresses = [...others.map(read), llms].flatMap(
            (text) => text.match(/[\w.+-]+@[\w-]+\.\w{2,}/g) ?? []
        )
        expect(addresses).toEqual([])
    })

    it.each([
        'index.html',
        'contact/index.html',
        'legal/accessibility/index.html',
        'help/index.html',
    ])('links %s to its translation', (page) => {
        const path = page.replace(/index\.html$/, '')
        for (const html of [read(page), read(join('fr', page))]) {
            expect(html).toContain(
                `hreflang="fr" href="${SITE_URL}/fr/${path}"`
            )
            expect(html).toContain(`hreflang="en" href="${SITE_URL}/${path}"`)
        }
    })
})
