import { fileURLToPath } from 'node:url'
import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

// `npm run analyze` writes an interactive treemap of the bundle to
// build/analyze/stats.html (never part of a normal build).
const analyze = process.env.ANALYZE === 'true'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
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
    server: {
        port: 3000,
    },
})
