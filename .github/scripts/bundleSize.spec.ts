import { describe, expect, it } from 'vitest'
import { firstLoadFiles, parseBudgets } from './bundleSize.ts'

describe('firstLoadFiles', () => {
    const manifest = {
        'index.html': {
            file: 'assets/index.js',
            imports: ['_shared.js'],
            dynamicImports: ['src/App.tsx', 'src/Lazy.tsx'],
            css: ['assets/index.css'],
        },
        '_shared.js': { file: 'assets/shared.js', imports: ['_deep.js'] },
        '_deep.js': { file: 'assets/deep.js', imports: ['_shared.js'] },
        'src/App.tsx': {
            file: 'assets/App.js',
            imports: ['_shared.js', '_app.js'],
            dynamicImports: ['src/Lazy.tsx'],
        },
        '_app.js': { file: 'assets/app-dep.js' },
        'src/Lazy.tsx': { file: 'assets/Lazy.js' },
    }

    it('follows static imports only, once each', () => {
        expect(firstLoadFiles(manifest, ['index.html'])).toEqual([
            'assets/index.js',
            'assets/shared.js',
            'assets/deep.js',
        ])
    })

    it('adds the chunks of the given lazy-loaded modules', () => {
        expect(firstLoadFiles(manifest, ['index.html', 'src/App.tsx'])).toEqual(
            [
                'assets/index.js',
                'assets/shared.js',
                'assets/deep.js',
                'assets/App.js',
                'assets/app-dep.js',
            ]
        )
    })

    it('throws on a module that is not a chunk of the build', () => {
        expect(() =>
            firstLoadFiles(manifest, ['index.html', 'src/Inlined.tsx'])
        ).toThrow('Not a chunk of the build: src/Inlined.tsx')
    })
})

describe('parseBudgets', () => {
    it('reads app:kB budgets, app names with spaces included', () => {
        expect(
            parseBudgets([
                '--json',
                '--budget=feedback:330',
                '--budget=feedback talk:345.5',
            ])
        ).toEqual({ feedback: 330_000, 'feedback talk': 345_500 })
    })

    it.each([
        '--budget=feedback',
        '--budget=nope:10',
        '--budget=constructor:10',
        '--budget=feedback:0',
    ])('rejects %s', (arg) => {
        expect(() => parseBudgets([arg])).toThrow('Invalid budget')
    })
})
