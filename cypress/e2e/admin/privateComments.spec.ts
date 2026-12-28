import { AdminApp } from '../../support/AdminApp'
import { stringGenerator } from '../../utils/generateString'

const privateCommentsSwitch = 'input[name=privateComments]'

describe('Private comments setting', () => {
    const app = new AdminApp()

    it('changes only once confirmed, both ways', () => {
        cy.clearFirebaseInstallAndAuth()
        app.open()
        app.loginIfNeeded()
        app.create(`private-comments ${stringGenerator()}`)
        app.settings.open()
        cy.get(privateCommentsSwitch).should('not.be.checked')
        cy.checkAccessibility()

        cy.get(privateCommentsSwitch).should('not.be.checked').click()
        cy.contains('Make the comments private?')
        cy.checkAccessibility()
        cy.contains('button', 'Cancel').click()
        cy.contains('Make the comments private?').should('not.exist')
        cy.get(privateCommentsSwitch).should('not.be.checked').click()
        cy.contains('button', 'Make private').click()
        cy.get(privateCommentsSwitch).should('be.checked')

        cy.reload()
        cy.get(privateCommentsSwitch).should('be.checked').click()
        cy.contains('button', 'Make public').click()
        cy.get(privateCommentsSwitch).should('not.be.checked')

        cy.reload()
        cy.get(privateCommentsSwitch).should('not.be.checked')
    })
})
