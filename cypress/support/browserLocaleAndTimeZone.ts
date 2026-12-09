// The specs assert dates the app formats with the browser's locale ("Friday,
// June 28", "December 2026"). Without this, they follow the machine running
// the tests: a French macOS makes Electron render "vendredi 28 juin". The
// feedback app shows talk dates in the event's time zone, whatever the
// browser's, but admin pages and date pickers still use the browser's time
// zone: pin both for every test, so no assertion depends on the machine.
//
// It runs before each test, so after any describe-level before() hook: a
// before() hook that renders dates would not be pinned yet.
import { APP_LANG, TEST_TIME_ZONE } from '../testedProjectContent.js'

type EmulationCommand =
    | {
          command: 'Emulation.setLocaleOverride'
          // Omitted: clears the override.
          params: { locale?: string }
      }
    | {
          command: 'Emulation.setTimezoneOverride'
          // Empty: clears the override.
          params: { timezoneId: string }
      }

const sendEmulationCommand = ({ command, params }: EmulationCommand) =>
    Cypress.automation('remote:debugger:protocol', { command, params })

// The DevTools session that set an override can change it again directly.
// Each spec gets a new session in `cypress run`, which drops its overrides.
const pinLocaleAndTimeZone = async () => {
    await sendEmulationCommand({
        command: 'Emulation.setLocaleOverride',
        params: { locale: APP_LANG },
    })
    await sendEmulationCommand({
        command: 'Emulation.setTimezoneOverride',
        params: { timezoneId: TEST_TIME_ZONE },
    })
}

// `cypress open` keeps one tab for the whole session: give the Cypress app
// back the machine's locale and time zone once the spec is done.
const clearLocaleAndTimeZone = async () => {
    await sendEmulationCommand({
        command: 'Emulation.setLocaleOverride',
        params: {},
    })
    await sendEmulationCommand({
        command: 'Emulation.setTimezoneOverride',
        params: { timezoneId: '' },
    })
}

// The Chrome DevTools Protocol exists in Chrome, Chromium, Edge and Electron.
const isChromium = () => Cypress.browser.family === 'chromium'

beforeEach(() => {
    if (!isChromium()) {
        cy.log(
            `Locale and time zone not pinned in ${Cypress.browser.name}: date assertions follow this machine`
        )
        return
    }
    cy.wrap(pinLocaleAndTimeZone(), { log: false })
    // The app's frame shares this renderer: fail here, not in a date
    // assertion, if the override stops reaching it.
    cy.window({ log: false }).then((win) => {
        const { locale, timeZone } = win.Intl.DateTimeFormat().resolvedOptions()
        expect(locale, 'browser locale').to.equal(APP_LANG)
        expect(timeZone, 'browser time zone').to.equal(TEST_TIME_ZONE)
    })
})

after(() => {
    if (isChromium()) {
        cy.wrap(clearLocaleAndTimeZone(), { log: false })
    }
})
