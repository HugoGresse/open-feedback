import type { Plugin } from 'vite'

const FONT_FACES = /@font-face\s*\{[^}]*\}/g
const STYLESHEETS = /<link rel="stylesheet" crossorigin href="\/([^"]+\.css)">/g

/** Splits the @font-face rules of a stylesheet from its other ones. */
export const splitFontFaces = (css: string) => ({
    fontFaces: (css.match(FONT_FACES) ?? []).join(''),
    styles: css.replace(FONT_FACES, '').trim(),
})

/**
 * The stylesheet of index.html holds the style of the feedback app and the
 * @font-face rules of Roboto. As a blocking stylesheet, it would hold back the
 * first paint behind the JavaScript downloading alongside. So:
 * - the style goes inline in the page: no paint of the app comes without it
 * - the fonts (font-display: swap) stay in the file, loaded without blocking
 */
export const feedbackStylesheet = (): Plugin => ({
    name: 'feedback-stylesheet',
    apply: 'build',
    transformIndexHtml: {
        order: 'post',
        handler: (html, { path, bundle }) => {
            // Storybook builds its own page with this config
            if (path !== '/index.html') {
                return html
            }
            const fileNames = [...html.matchAll(STYLESHEETS)].map(
                ([, fileName]) => fileName
            )
            const stylesheet = bundle?.[fileNames[0]]
            if (fileNames.length !== 1 || stylesheet?.type !== 'asset') {
                throw new Error(
                    `feedback-stylesheet: expected the one stylesheet of index.html, found ${fileNames.length}`
                )
            }
            const { fontFaces, styles } = splitFontFaces(
                stylesheet.source.toString()
            )
            if (!fontFaces || !styles || styles.includes('</style')) {
                throw new Error(
                    `feedback-stylesheet: expected fonts and a style to inline in ${stylesheet.fileName}`
                )
            }
            stylesheet.source = fontFaces

            return html.replace(
                STYLESHEETS,
                () =>
                    `<style>${styles}</style>\n    <link rel="stylesheet" crossorigin href="/${stylesheet.fileName}" media="print" onload="this.media='all'">`
            )
        },
    },
})
