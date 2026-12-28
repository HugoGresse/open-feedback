const { triggerSaveKeypress } = require('../utils/triggerSaveKeyPress')
import 'cypress-if'

// Fill an input at once, usage: cy.get(...).fill("text")
// From https://github.com/cypress-io/cypress/issues/566#issuecomment-605355300
Cypress.Commands.add(
    'fill',
    {
        prevSubject: 'element',
    },
    ($subject, value) => {
        const el = $subject[0]
        el.value = value
        return cy.wrap($subject).type('t{backspace}')
    }
)

Cypress.Commands.add('typeSaveButtons', () => {
    cy.document().then((doc) => {
        triggerSaveKeypress(doc)
    })
})

Cypress.Commands.add('clearFirebaseInstallAndAuth', () => {
    cy.clearAllCookies()
    indexedDB.deleteDatabase('firebaseLocalStorageDb')
    indexedDB.deleteDatabase('firebase-installations-database')
    indexedDB.deleteDatabase('firebase-heartbeat-database')
})

Cypress.Commands.add('clickOnFakeLoginButtonIfVisible', () => {
    cy.getCookie('isLoggedIn').then((isLoggedIn) => {
        console.log('cookie', isLoggedIn)
        cy.log('isLoggedIn? ' + JSON.stringify(isLoggedIn))

        if (!isLoggedIn || isLoggedIn.value !== 'true') {
            cy.get('.fakeLogin').click()
        }
    })
})

let spyConsoleError
Cypress.on('window:before:load', (win) => {
    spyConsoleError = cy.spy(win.console, 'error').as('consoleError')
})

Cypress.Commands.add('getConsoleError', () => {
    return spyConsoleError
})

afterEach(function () {
    if (spyConsoleError) {
        // expect(spyConsoleError).to.be.callCount(0)
    }
})
