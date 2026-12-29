import type { Plugin } from 'vite'

/** The page of the app, for every URL that is not a file, see firebase.json. */
export const APP_SHELL = 'app.html'

/**
 * Names the page of the app app.html in the build: index.html, the page at /,
 * is the home page of the website (website/).
 */
export const appShell = (): Plugin => ({
    name: 'app-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
        order: 'post',
        handler: (_options, bundle) => {
            // Storybook builds its own page with this config
            const page = bundle['index.html']
            if (page) {
                page.fileName = APP_SHELL
            }
        },
    },
})
