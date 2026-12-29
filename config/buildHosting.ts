/**
 * Builds what Firebase Hosting serves, in dist/: the app, then the website
 * (website/) next to it.
 *
 * Usage: node config/buildHosting.ts [--mode preview]
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const APP = join(ROOT, 'dist')
const WEBSITE = join(ROOT, 'website')

/** Files of `from`, relative to it, that `to` already has. */
export const findConflicts = (from: string, to: string): string[] =>
    readdirSync(from, { recursive: true, withFileTypes: true })
        .filter((entry) => !entry.isDirectory())
        .map((entry) => relative(from, join(entry.parentPath, entry.name)))
        .filter((file) => existsSync(join(to, file)))

const run = (cwd: string, command: string, args: string[]) =>
    execFileSync(join(cwd, 'node_modules', '.bin', command), args, {
        cwd,
        stdio: 'inherit',
    })

const main = () => {
    const args = process.argv.slice(2)
    if (!existsSync(join(WEBSITE, 'node_modules'))) {
        throw new Error('Run `npm ci --prefix website` first')
    }
    run(ROOT, 'vite', ['build', ...args])
    run(WEBSITE, 'astro', ['build', ...args])

    const built = join(WEBSITE, 'dist')
    const conflicts = findConflicts(built, APP)
    if (conflicts.length > 0) {
        throw new Error(
            `The app and the website both have: ${conflicts.join(', ')}`
        )
    }
    cpSync(built, APP, { recursive: true })
}

if (import.meta.main) {
    main()
}
