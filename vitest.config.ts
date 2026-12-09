import { defineConfig } from 'vitest/config'

export default defineConfig({
    plugins: [],
    test: {
        include: [
            '.github/scripts/*.spec.ts',
            'config/*.spec.js',
            'config/*.spec.ts',
            'functions/src/**/*.spec.ts',
            'src/**/*.spec.ts',
        ],
        globals: true,
    },
})
