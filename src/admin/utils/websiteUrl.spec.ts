import { describe, expect, it } from 'vitest'
import { websiteUrl } from './websiteUrl'

describe('websiteUrl', () => {
    it.each([
        ['fr', '/fr/#faq'],
        ['fr-CA', '/fr/#faq'],
        ['en', '/#faq'],
        ['de', '/#faq'],
        [undefined, '/#faq'],
    ])('gives the page for %s', (language, url) => {
        expect(websiteUrl('/#faq', language)).toBe(url)
    })
})
