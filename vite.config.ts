import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

// `npm run analyze` writes an interactive treemap of the bundle to
// build/analyze/stats.html (never part of a normal build).
const analyze = process.env.ANALYZE === 'true'

/**
 * The stylesheet of index.html holds the body font and the @font-face rules
 * of Roboto (font-display: swap), nothing the loader of index.html needs (its
 * style is inline): it loads without holding back the first paint, which
 * would otherwise wait for it behind the JavaScript downloading alongside.
 */
const nonBlockingStylesheet = (): Plugin => ({
    name: 'non-blocking-stylesheet',
    apply: 'build',
    transformIndexHtml: {
        order: 'post',
        handler: (html, { path }) => {
            // Storybook builds its own page with this config
            if (path !== '/index.html') {
                return html
            }
            const stylesheet =
                /<link rel="stylesheet" crossorigin href="([^"]+\.css)">/
            if (!stylesheet.test(html)) {
                throw new Error(
                    'non-blocking-stylesheet: the stylesheet link of index.html changed'
                )
            }
            return html.replace(
                stylesheet,
                `<link rel="stylesheet" crossorigin href="$1" media="print" onload="this.media='all'">`
            )
        },
    },
})

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        nonBlockingStylesheet(),
        analyze &&
            (visualizer({
                filename: 'build/analyze/stats.html',
                gzipSize: true,
                brotliSize: true,
            }) as PluginOption),
    ],
    resolve: {
        alias: [
            // Firestore only uses re2js for Pipelines, see the stub.
            {
                find: /^re2js$/,
                replacement: fileURLToPath(
                    new URL(
                        './src/utils/firebase/re2jsStub.ts',
                        import.meta.url
                    )
                ),
            },
        ],
    },
    build: {
        // Fonts stay files: inlined in the CSS, which blocks the first paint,
        // every subset would be downloaded, used or not (see unicode-range).
        assetsInlineLimit: (file) =>
            /\.woff2?$/.test(file) ? false : undefined,
    },
    server: {
        port: 3000,
    },
})
