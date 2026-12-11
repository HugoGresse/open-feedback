/**
 * Size of the JavaScript the browser downloads, per app, from a production
 * build made with `vite build --manifest` (`npm run size` builds and runs it).
 *
 * "First load" is what an app downloads to render its first page: the entry
 * chunk, the lazy-loaded chunk of its route, and every chunk these import
 * statically. Chunks a page loads later on (the admin sign-in form, the
 * Analytics SDK) are not counted. "Total" is every JavaScript file of the
 * build.
 *
 * Usage: node .github/scripts/bundleSize.ts [--json] [--budget=app:kB]...
 *        [dist directory]
 *
 * `--budget=feedback:330` fails (exit code 1) when the gzipped first load of
 * the feedback app is over 330 kB.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

interface ManifestChunk {
    file: string
    imports?: string[]
    dynamicImports?: string[]
    css?: string[]
}
type Manifest = Record<string, ManifestChunk>

export interface Size {
    raw: number
    gzip: number
    brotli: number
}

// The lazy-loaded modules an app's route renders, besides index.html. Each
// one must be a chunk of the build: the measure fails otherwise, rather than
// leave a budget measuring less than it says.
const apps: Record<string, string[]> = {
    // The talk list, the page a project link opens: FeedbackApp is in the
    // entry chunk
    feedback: [],
    // A talk page opened directly (a QR code on a talk)
    'feedback talk': ['src/feedback/talk/Talk.tsx'],
    root: ['src/root/Root.tsx'],
    admin: ['src/admin/AdminApp.tsx'],
}

const sizeOf = (bytes: Buffer): Size => ({
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length,
})

const add = (a: Size, b: Size): Size => ({
    raw: a.raw + b.raw,
    gzip: a.gzip + b.gzip,
    brotli: a.brotli + b.brotli,
})

const zero: Size = { raw: 0, gzip: 0, brotli: 0 }

/** `app:kB` budgets of the gzipped first loads. */
export const parseBudgets = (args: string[]): Record<string, number> =>
    Object.fromEntries(
        args
            .filter((arg) => arg.startsWith('--budget='))
            .map((arg) => {
                const value = arg.slice('--budget='.length)
                const separator = value.lastIndexOf(':')
                const app = value.slice(0, separator)
                const kB = Number(value.slice(separator + 1))
                if (separator < 1 || !Object.hasOwn(apps, app) || !(kB > 0)) {
                    throw new Error(`Invalid budget: ${arg}`)
                }
                return [app, kB * 1000]
            })
    )

/**
 * The JavaScript files a list of manifest entries loads, static imports
 * included. Throws when an entry is not in the manifest.
 */
export const firstLoadFiles = (
    manifest: Manifest,
    entries: string[]
): string[] => {
    const missing = entries.filter((entry) => !manifest[entry])
    if (missing.length > 0) {
        throw new Error(
            `Not a chunk of the build: ${missing.join(', ')}. Update the apps of bundleSize.ts.`
        )
    }
    const files = new Set<string>()
    const visit = (key: string) => {
        const chunk = manifest[key]
        if (!chunk || files.has(chunk.file)) {
            return
        }
        files.add(chunk.file)
        for (const imported of chunk.imports ?? []) {
            visit(imported)
        }
    }
    for (const entry of entries) {
        visit(entry)
    }
    return [...files].filter((file) => file.endsWith('.js'))
}

const kB = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`

const main = () => {
    const args = process.argv.slice(2)
    const json = args.includes('--json')
    const budgets = parseBudgets(args)
    const dist = args.find((arg) => !arg.startsWith('--')) ?? 'dist'
    const manifest: Manifest = JSON.parse(
        readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8')
    )
    const cache = new Map<string, Size>()
    const fileSize = (file: string) => {
        let size = cache.get(file)
        if (!size) {
            size = sizeOf(readFileSync(join(dist, file)))
            cache.set(file, size)
        }
        return size
    }

    const result: Record<string, { files: string[]; size: Size }> = {}
    for (const [app, modules] of Object.entries(apps)) {
        const files = firstLoadFiles(manifest, ['index.html', ...modules])
        result[app] = {
            files,
            size: files.map(fileSize).reduce(add, zero),
        }
    }
    const allJs = readdirSync(join(dist, 'assets'))
        .filter((file) => file.endsWith('.js'))
        .map((file) => `assets/${file}`)
    const total = allJs.map(fileSize).reduce(add, zero)

    const overBudget = Object.entries(budgets).filter(
        ([app, budget]) => result[app].size.gzip > budget
    )
    for (const [app, budget] of overBudget) {
        process.stderr.write(
            `The ${app} first load is ${kB(result[app].size.gzip)} gzip, over its budget of ${kB(budget)}. See \`npm run analyze\`.\n`
        )
    }
    if (overBudget.length > 0) {
        process.exitCode = 1
    }

    if (json) {
        process.stdout.write(
            `${JSON.stringify({ firstLoad: result, total }, null, 2)}\n`
        )
        return
    }
    const lines = [
        '| JavaScript | raw | gzip | brotli |',
        '| --- | ---: | ---: | ---: |',
        ...Object.entries(result).map(
            ([app, { size }]) =>
                `| ${app} first load | ${kB(size.raw)} | ${kB(size.gzip)}${budgets[app] ? ` (budget ${kB(budgets[app])})` : ''} | ${kB(size.brotli)} |`
        ),
        `| total (${allJs.length} files) | ${kB(total.raw)} | ${kB(total.gzip)} | ${kB(total.brotli)} |`,
        '',
        '```',
        ...Object.entries(result).flatMap(([app, { files }]) => [
            `${app} first load:`,
            ...files
                .map((file) => ({ file, size: fileSize(file) }))
                .sort((a, b) => b.size.gzip - a.size.gzip)
                .map(
                    ({ file, size }) =>
                        `  ${kB(size.gzip).padStart(9)} gzip  ${kB(size.raw).padStart(9)} raw  ${file}`
                ),
        ]),
        '```',
    ]
    process.stdout.write(`${lines.join('\n')}\n`)
}

if (import.meta.main) {
    main()
}
