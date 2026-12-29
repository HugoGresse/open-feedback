import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { APP_SHELL, appShell } from './appShell.ts'
import { findConflicts } from './findConflicts.ts'

let folder: string

const write = (file: string, content = '') => {
    mkdirSync(join(folder, file, '..'), { recursive: true })
    writeFileSync(join(folder, file), content)
}

beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'build-hosting-'))
})

afterAll(() => {
    rmSync(folder, { recursive: true, force: true })
})

describe('findConflicts', () => {
    it('gives the files both have, not the folders', () => {
        write('app/favicon.png')
        write('app/assets/app.js')
        write('website/favicon.png')
        write('website/assets/website.js')

        expect(
            findConflicts(join(folder, 'website'), join(folder, 'app'))
        ).toEqual(['favicon.png'])
    })
})

describe('appShell', () => {
    it('leaves index.html to the website', async () => {
        write(
            'source/index.html',
            '<script type="module" src="/a.js"></script>'
        )
        write('source/a.js', 'document.title = "app"')

        const result = await build({
            configFile: false,
            root: join(folder, 'source'),
            logLevel: 'silent',
            plugins: [appShell()],
            build: { write: false },
        })

        const output = 'output' in result ? result.output : []
        const pages = output
            .map(({ fileName }) => fileName)
            .filter((fileName) => fileName.endsWith('.html'))
        expect(pages).toEqual([APP_SHELL])
    })
})
