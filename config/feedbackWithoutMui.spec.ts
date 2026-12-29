import { describe, expect, it } from 'vitest'
import { type Chunk, getFeedbackModules } from './feedbackWithoutMui.ts'

const chunk = (
    moduleIds: string[],
    {
        facadeModuleId = null,
        imports = [],
        dynamicImports = [],
    }: Partial<Chunk> = {}
): Chunk => ({ facadeModuleId, moduleIds, imports, dynamicImports })

describe('getFeedbackModules', () => {
    it('follows the static and lazy imports of the entry', () => {
        expect(
            getFeedbackModules({
                'index.js': chunk(['/src/index.tsx'], {
                    facadeModuleId: '/index.html',
                    imports: ['shared.js'],
                    dynamicImports: ['Talk.js'],
                }),
                'shared.js': chunk(['/src/shared.ts'], {
                    imports: ['index.js'],
                }),
                'Talk.js': chunk(['/src/feedback/talk/Talk.tsx'], {
                    dynamicImports: ['QRCode.js'],
                }),
                'QRCode.js': chunk(['/src/baseComponents/QRCode.tsx']),
            })
        ).toEqual([
            '/src/index.tsx',
            '/src/shared.ts',
            '/src/feedback/talk/Talk.tsx',
            '/src/baseComponents/QRCode.tsx',
        ])
    })

    it('leaves out what only the other apps load', () => {
        expect(
            getFeedbackModules({
                'index.js': chunk(['/src/index.tsx'], {
                    facadeModuleId: '/index.html',
                    dynamicImports: ['AdminApp.js', 'Talk.js'],
                }),
                'AdminApp.js': chunk(['/src/admin/AdminApp.tsx'], {
                    imports: ['TextField.js', 'QRCode.js'],
                }),
                'TextField.js': chunk(['/node_modules/@mui/TextField.js']),
                'Talk.js': chunk(['/src/feedback/talk/Talk.tsx'], {
                    imports: ['QRCode.js'],
                }),
                'QRCode.js': chunk(['/src/baseComponents/QRCode.tsx']),
            })
        ).toEqual([
            '/src/index.tsx',
            '/src/feedback/talk/Talk.tsx',
            '/src/baseComponents/QRCode.tsx',
        ])
    })

    it('keeps another app when it is not lazy-loaded', () => {
        expect(
            getFeedbackModules({
                'index.js': chunk(['/src/admin/AdminApp.tsx'], {
                    facadeModuleId: '/index.html',
                    imports: ['SuperAdminApp.js'],
                }),
                'SuperAdminApp.js': chunk([
                    '/src/superAdmin/SuperAdminApp.tsx',
                ]),
            })
        ).toEqual([
            '/src/admin/AdminApp.tsx',
            '/src/superAdmin/SuperAdminApp.tsx',
        ])
    })

    it('finds nothing in a Storybook build', () => {
        expect(
            getFeedbackModules({
                'iframe.js': chunk(['/node_modules/@mui/Button.js'], {
                    facadeModuleId: '/iframe.html',
                }),
            })
        ).toEqual([])
    })
})
