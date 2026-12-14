import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// Outside a browser, Firebase Auth exports no resolver class: a stand-in
// with the getter the browser one has.
const auth = vi.hoisted(() => ({
    BrowserResolver: class {
        get _shouldInitProactively() {
            return true
        }
        _openPopup() {}
    },
}))
vi.mock('firebase/auth', () => ({
    browserPopupRedirectResolver: auth.BrowserResolver,
}))

const { isSignInPage, popupRedirectResolver } = await import(
    './popupRedirectResolver'
)

type Resolver = { _shouldInitProactively: boolean; _openPopup: unknown }
const instance = (resolver: unknown) => new (resolver as new () => Resolver)()

describe('popupRedirectResolver', () => {
    it('is the browser resolver on a sign-in page', () => {
        expect(popupRedirectResolver({ signInPage: true })).toBe(
            auth.BrowserResolver
        )
    })

    it('is the browser resolver without its early start elsewhere', () => {
        const resolver = instance(popupRedirectResolver({ signInPage: false }))
        expect(resolver).toBeInstanceOf(auth.BrowserResolver)
        expect(resolver._shouldInitProactively).toBe(false)
        expect(resolver._openPopup).toBe(
            auth.BrowserResolver.prototype._openPopup
        )
    })

    it('is the same class each time, as initializeAuth compares its options', () => {
        expect(popupRedirectResolver({ signInPage: false })).toBe(
            popupRedirectResolver({ signInPage: false })
        )
    })
})

describe('isSignInPage', () => {
    it.each([
        ['/', true],
        ['/admin/', true],
        ['/admin/abc/dashboard', true],
        ['/superadmin/', true],
        ['/testprojectid', false],
        ['/testprojectid/2019-06-28', false],
        ['/testprojectid/2019-06-28/talkId', false],
        ['/Admin/', true],
        ['/SuperAdmin/', true],
        ['/administrator', false],
    ])('%s: %s', (pathname, expected) => {
        expect(isSignInPage(pathname)).toBe(expected)
    })
})

// The resolver overrides a getter internal to Firebase Auth: a release that
// renames it, or stops reading it to start the resolver during the Auth
// initialization, silently brings back the early iframe load.
describe('Firebase Auth browser build', () => {
    const authDist = join(
        dirname(
            createRequire(
                createRequire(import.meta.url).resolve('firebase/auth')
            ).resolve('@firebase/auth/package.json')
        ),
        'dist',
        'esm'
    )
    const sources = readdirSync(authDist)
        .filter((file) => file.endsWith('.js'))
        .map((file) => readFileSync(join(authDist, file), 'utf8'))
        .filter((source) =>
            source.includes('class BrowserPopupRedirectResolver')
        )

    it('starts the resolver early only when _shouldInitProactively is true', () => {
        expect(sources).toHaveLength(1)
        const [source] = sources
        expect(source).toMatch(
            /if \(this\._popupRedirectResolver\?\._shouldInitProactively\) \{[^}]*await this\._popupRedirectResolver\._initialize\(this\);/
        )
        expect(source).toMatch(
            /class BrowserPopupRedirectResolver \{[\s\S]*get _shouldInitProactively\(\) \{/
        )
        expect(source).toContain(
            'const browserPopupRedirectResolver = BrowserPopupRedirectResolver;'
        )
    })
})
