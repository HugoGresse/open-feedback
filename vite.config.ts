import { fileURLToPath } from 'node:url'
import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'
import { appShell } from './config/appShell.ts'
import { feedbackStylesheet } from './config/feedbackStylesheet.ts'
import { feedbackWithoutMui } from './config/feedbackWithoutMui.ts'

// `npm run analyze` writes an interactive treemap of the bundle to
// build/analyze/stats.html (never part of a normal build).
const analyze = process.env.ANALYZE === 'true'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        feedbackStylesheet(),
        feedbackWithoutMui(),
        appShell(),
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
        // Older than what Vite targets by default, for phones without the
        // `(width >= 600px)` syntax: they would lose every breakpoint.
        cssTarget: ['chrome88', 'edge88', 'firefox78', 'safari14'],
        // Fonts stay files: inlined in the CSS, every subset would be
        // downloaded, used or not (see unicode-range).
        assetsInlineLimit: (file) =>
            /\.woff2?$/.test(file) ? false : undefined,
    },
    server: {
        port: 3000,
    },
})
