import { defineConfig } from 'vitest/config'

export default defineConfig({
    plugins: [],
    test: {
        include: [
            'config/*.spec.js',
            'config/*.spec.ts',
            'functions/src/**/*.spec.ts',
            'src/**/*.spec.ts',
        ],
        globals: true,
    },
})
