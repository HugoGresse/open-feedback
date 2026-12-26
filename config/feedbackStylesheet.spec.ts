import { describe, expect, it } from 'vitest'
import { splitFontFaces } from './feedbackStylesheet.ts'

describe('splitFontFaces', () => {
    it('separates the @font-face rules from the other ones', () => {
        const roboto =
            '@font-face{font-family:Roboto;src:url(/assets/roboto.woff2)}'
        const robotoBold =
            '@font-face{font-family:Roboto;font-weight:500;src:url(/assets/roboto-500.woff2)}'

        expect(
            splitFontFaces(
                `${roboto}.a{color:red}${robotoBold}@media (min-width:600px){.a{color:blue}}`
            )
        ).toEqual({
            fontFaces: roboto + robotoBold,
            styles: '.a{color:red}@media (min-width:600px){.a{color:blue}}',
        })
    })
})
