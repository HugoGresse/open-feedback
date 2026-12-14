import { describe, expect, it } from 'vitest'
import { decodePath, isActivePath, isCurrentLocation } from './router'

describe('decodePath', () => {
    // wouter runs decodeURI after it: the result is what route params hold
    const params = (pathname: string) => decodeURI(decodePath(pathname))

    it('decodes reserved characters, as react-router did', () => {
        expect(params('/p/d/talk%3A1')).toBe('/p/d/talk:1')
        expect(params('/p/d/a%26b%2Bc')).toBe('/p/d/a&b+c')
    })

    it('decodes once', () => {
        expect(params('/p/d/my%20talk')).toBe('/p/d/my talk')
        expect(params('/p/d/a%2525b')).toBe('/p/d/a%25b')
    })

    it('keeps an encoded slash inside its segment', () => {
        expect(params('/p/d/a%2Fb')).toBe('/p/d/a%2Fb')
    })

    it('keeps a malformed segment as typed', () => {
        expect(decodePath('/p/100%/x')).toBe('/p/100%/x')
    })
})

describe('isCurrentLocation', () => {
    const current = new URL('https://example.com/p/2026-06-28?hideHeader=1#top')
    const location = current as unknown as Location

    it('matches the same path, query and hash', () => {
        expect(
            isCurrentLocation('/p/2026-06-28?hideHeader=1#top', location)
        ).toBe(true)
    })

    it('does not match another path, query or hash', () => {
        expect(isCurrentLocation('/p/2026-06-28', location)).toBe(false)
        expect(
            isCurrentLocation('/p/2026-06-29?hideHeader=1#top', location)
        ).toBe(false)
    })
})

describe('isActivePath', () => {
    it('is active on the page itself, with or without trailing slash', () => {
        expect(
            isActivePath('/admin/event/x/talks/', '/admin/event/x/talks/')
        ).toBe(true)
        expect(
            isActivePath('/admin/event/x/talks', '/admin/event/x/talks/')
        ).toBe(true)
    })

    it('is active on a sub page', () => {
        expect(
            isActivePath('/admin/event/x/talks/1/', '/admin/event/x/talks/')
        ).toBe(true)
    })

    it('is not active on a sibling sharing a prefix', () => {
        expect(
            isActivePath(
                '/admin/event/x/talksArchive/',
                '/admin/event/x/talks/'
            )
        ).toBe(false)
        expect(
            isActivePath('/admin/event/x/speakers/', '/admin/event/x/talks/')
        ).toBe(false)
    })

    it('ignores the case', () => {
        expect(isActivePath('/Admin/', '/admin')).toBe(true)
    })

    it('makes the root active on the root only', () => {
        expect(isActivePath('/', '/')).toBe(true)
        expect(isActivePath('/admin/', '/')).toBe(false)
    })
})
