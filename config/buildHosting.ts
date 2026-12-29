/**
 * Builds what Firebase Hosting serves, in dist/: the app, then the website
 * (website/) next to it.
 *
 * Usage: node config/buildHosting.ts [--mode preview]
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findConflicts } from './findConflicts.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const APP = join(ROOT, 'dist')
const WEBSITE = join(ROOT, 'website')

/** With this Node, and not node_modules/.bin, which Windows cannot start. */
const build = (cwd: string, bin: string) =>
    execFileSync(
        process.execPath,
        [join(cwd, 'node_modules', bin), 'build', ...process.argv.slice(2)],
        { cwd, stdio: 'inherit' }
    )

if (!existsSync(join(WEBSITE, 'node_modules'))) {
    throw new Error('Run `npm ci --prefix website` first')
}
build(ROOT, 'vite/bin/vite.js')
build(WEBSITE, 'astro/bin/astro.mjs')

const built = join(WEBSITE, 'dist')
const conflicts = findConflicts(built, APP)
if (conflicts.length > 0) {
    throw new Error(
        `The app and the website both have: ${conflicts.join(', ')}`
    )
}
cpSync(built, APP, { recursive: true })
