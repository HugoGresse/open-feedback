import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { RE2JS } from './re2jsStub'

describe('RE2JS stub', () => {
    it('throws, with a message naming the stub, instead of compiling', () => {
        const consoleError = vi
            .spyOn(console, 'error')
            .mockImplementation(() => {})
        expect(() => RE2JS.compile('a.c')).toThrow('re2js is not bundled')
        expect(consoleError).toHaveBeenCalledOnce()
        consoleError.mockRestore()
    })
})

// Firestore must only compile patterns, inside the expression evaluation
// that catches the stub's error: a new Firestore version calling more of
// re2js (at import time, say) has to be checked before it ships with the stub.
describe('Firestore use of re2js', () => {
    const firestoreDist = join(
        dirname(createRequire(import.meta.url).resolve('@firebase/firestore')),
        '..'
    )
    const browserBuilds = readdirSync(join(firestoreDist, 'dist'))
        .filter((file) => file.endsWith('.esm.js'))
        .map((file) => readFileSync(join(firestoreDist, 'dist', file), 'utf8'))
        .filter((source) => source.includes("from 're2js'"))

    it('imports only RE2JS from re2js', () => {
        expect(browserBuilds.length).toBeGreaterThan(0)
        for (const source of browserBuilds) {
            expect(source.match(/import \{[^}]*\} from 're2js'/g)).toEqual([
                "import { RE2JS } from 're2js'",
            ])
        }
    })

    it('only compiles patterns, then calls matches() or test()', () => {
        for (const source of browserBuilds) {
            const calls = new Set(source.match(/RE2JS\.\w+/g))
            expect([...calls]).toEqual(['RE2JS.compile'])
            // What a compiled pattern is used for, right after compile()
            for (const match of source.matchAll(
                /(?:(\w+) = )?RE2JS\.compile\([^)]*\)/g
            )) {
                const [call, variable] = match
                const next = source.slice(
                    match.index + call.length,
                    match.index + call.length + 300
                )
                const use = variable
                    ? next.match(new RegExp(`\\b${variable}\\.(\\w+)\\(`))
                    : next.match(/^\.(\w+)\(/)
                expect(use?.[1]).toMatch(/^(matches|test)$/)
            }
        }
    })
})
