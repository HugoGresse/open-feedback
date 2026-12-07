// The specs assert dates the app formats with the browser's locale ("Friday,
// June 28", "December 2026"), and the talk list groups talks by the browser's
// local day. Without this, both follow the machine running the tests: a French
// macOS makes Electron render "vendredi 28 juin", and a time zone far from the
// seeded talks' +02:00 moves them to another day. Pin both for every test.
import { APP_LANG } from '../testedProjectContent.js'

// The seeded talks (cypress/testedProjectContent.js jsonUrl) are at +02:00.
export const TEST_TIME_ZONE = 'Europe/Paris'

const sendDebuggerCommand = (command: string, params: object) =>
    Cypress.automation('remote:debugger:protocol', { command, params })

// An override can't be set while another one is in effect, so clear it
// first (empty params) on every test: the browser keeps it across specs.
const pinLocaleAndTimeZone = async () => {
    await sendDebuggerCommand('Emulation.setLocaleOverride', {})
    await sendDebuggerCommand('Emulation.setLocaleOverride', {
        locale: APP_LANG,
    })
    await sendDebuggerCommand('Emulation.setTimezoneOverride', {
        timezoneId: '',
    })
    await sendDebuggerCommand('Emulation.setTimezoneOverride', {
        timezoneId: TEST_TIME_ZONE,
    })
}

beforeEach(() => {
    // Chrome DevTools Protocol: Chrome, Chromium, Edge and Electron only.
    if (Cypress.browser.family !== 'chromium') {
        throw new Error(
            `The E2E specs need a Chromium browser to pin the locale and time zone, got ${Cypress.browser.name}`
        )
    }
    cy.wrap(pinLocaleAndTimeZone(), { log: false })
})
