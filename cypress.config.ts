import { defineConfig } from 'cypress'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

// The Firebase project the app under test uses, so the specs reach its data on
// the emulators: `cy:start` serves the app with env-cmd -f .env.test.local,
// where the file wins over an exported VITE_PROJECT_ID.
const TEST_ENV_FILE = '.env.test.local'
const firebaseProjectId =
    (existsSync(TEST_ENV_FILE)
        ? parseEnv(readFileSync(TEST_ENV_FILE, 'utf8')).VITE_PROJECT_ID
        : undefined) ?? process.env.VITE_PROJECT_ID
if (!firebaseProjectId) {
    throw new Error(
        `VITE_PROJECT_ID is missing from ${TEST_ENV_FILE}: the specs need the Firebase project the app uses on the emulators`
    )
}

export default defineConfig({
    expose: {
        firebaseProjectId,
        firestoreTestProjectId: 'testprojectid',
    },
    viewportWidth: 1000,
    viewportHeight: 1000,
    projectId: '3nv53o',
    retries: {
        runMode: 2,
        openMode: 0,
    },
    e2e: {
        baseUrl: 'http://localhost:3000',
        specPattern: 'cypress/e2e/**/*.{js,jsx,ts,tsx}',

        setupNodeEvents(on) {
            on('before:browser:launch', (browser, launchOptions) => {
                if (browser.family === 'chromium') {
                    // running headless chrome in a virtualized environment forces pointer type to default to `NONE`
                    // to mimic "desktop" environment more correctly we force blink to have `pointer: fine` support
                    // this allows correct pickers behavior.
                    // This impact the used DateTimePicker in Material UI (MUI) between DesktopDateTimePicker and MobileDateTimePicker
                    launchOptions.args.push(
                        '--blink-settings=primaryPointerType=4'
                    )
                }

                return launchOptions
            })
        },
    },
})
