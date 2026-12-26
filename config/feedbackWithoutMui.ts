import type { Plugin } from 'vite'

const isMui = (moduleId: string) =>
    /\/node_modules\/@(mui|emotion)\//.test(moduleId)

/** The other apps, lazy-loaded from the same entry: they use Material UI. */
const OTHER_APPS = [
    '/src/admin/AdminApp.tsx',
    '/src/root/Root.tsx',
    '/src/superAdmin/SuperAdminApp.tsx',
]

export interface Chunk {
    isEntry: boolean
    moduleIds: string[]
    imports: string[]
    dynamicImports: string[]
}

/** The modules in the chunks the feedback app can load, lazy ones included. */
export const getFeedbackModules = (chunks: Record<string, Chunk>): string[] => {
    const isOtherApp = ({ moduleIds }: Chunk) =>
        moduleIds.some((id) => OTHER_APPS.some((app) => id.endsWith(app)))
    const toVisit = Object.keys(chunks).filter((name) => chunks[name].isEntry)
    const visited = new Set<Chunk>()

    for (const name of toVisit) {
        const chunk = chunks[name]
        if (chunk && !visited.has(chunk) && !isOtherApp(chunk)) {
            visited.add(chunk)
            toVisit.push(...chunk.imports, ...chunk.dynamicImports)
        }
    }
    return [...visited].flatMap(({ moduleIds }) => moduleIds)
}

/**
 * Fails the build when a page of the feedback app would download Material UI:
 * the voters open it on a phone, on the network of a conference.
 */
export const feedbackWithoutMui = (): Plugin => ({
    name: 'feedback-without-mui',
    apply: 'build',
    generateBundle(_, bundle) {
        const modules = getFeedbackModules(
            Object.fromEntries(
                Object.values(bundle)
                    .filter((file) => file.type === 'chunk')
                    .map((chunk) => [chunk.fileName, chunk])
            )
        )
        if (modules.some(isMui)) {
            const importers = modules.filter(
                (id) =>
                    !id.includes('/node_modules/') &&
                    this.getModuleInfo(id)?.importedIds.some(isMui)
            )
            this.error(
                `The feedback app must not load Material UI, use src/baseComponents/ui instead. It comes from:\n${importers.join('\n')}`
            )
        }
    },
})
