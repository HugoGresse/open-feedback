import { existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

/** Files of `from`, relative to it, that `to` already has. */
export const findConflicts = (from: string, to: string): string[] =>
    readdirSync(from, { recursive: true, withFileTypes: true })
        .filter((entry) => !entry.isDirectory())
        .map((entry) => relative(from, join(entry.parentPath, entry.name)))
        .filter((file) => existsSync(join(to, file)))
