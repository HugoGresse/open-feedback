export class Organization {
    newOrganization(name) {
        cy.contains('New organization').click()
        cy.get('input[name=name]').type(name).type('{enter}')
        cy.wait(1000)
    }

    close() {
        cy.contains('Go back to event list').click()
    }

    // Takes the focus when nothing else in the organization window has it
    getWindow() {
        return cy.get('.MuiModal-root > .MuiContainer-root')
    }

    openVotingForm() {
        cy.get('#tab-1').click()
    }

    openTheme() {
        cy.get('#tab-2').click()
    }

    openIntegration() {
        cy.get('#tab-3').click()
    }

    assertNewOrgScreen(orgName, users = []) {
        this.getWindow().find('h2').should('contain', orgName)
        cy.get('#orgUsers ul').should('have.length', users.length)

        if (users.length === 1) {
            cy.get('#orgUsers ul li')
                .first()
                .contains('Owner')
                .should('have.attr', 'aria-disabled', 'true')
        }
    }

    openUserRoleInfo(userIndex) {
        cy.get('#orgUsers ul li')
            .eq(userIndex)
            .within(() => {
                cy.get(
                    'button[aria-label="Description of organization roles"]'
                ).click()
            })
    }

    closeUserRoleInfo() {
        cy.contains('Back').click()
    }

    assertUserRoleInfo() {
        cy.get('.MuiDialog-paper').should('contain', 'Admin')
        cy.get('.MuiDialog-paper').should('contain', 'Owner')
        cy.get('.MuiDialog-paper').should('contain', 'Editor')
        cy.get('.MuiDialog-paper').should('contain', 'Viewer')
        cy.get('.MuiDialog-paper p').should('have.length', 4)
        cy.get('button').should('contain', 'Back').should('be.visible')
    }

    addLanguage(lang) {
        cy.get('#languages').type(lang).type('{downarrow}').type('{enter}')
    }

    openSettings() {
        cy.contains('Settings').click()
    }

    saveSettings() {
        cy.contains('Save').click()
    }

    setOrganizationName(name) {
        cy.get('input[name=name]').clear().type(name)
    }

    renameInline(name) {
        cy.get('h2 button').click()
        cy.get('input[name=organizationName]').clear().type(`${name}{enter}`)
    }

    cancelInlineRename(name) {
        cy.get('h2 button').click()
        cy.get('input[name=organizationName]').clear().type(`${name}{esc}`)
    }

    deleteOrganization(name) {
        cy.contains('button', 'Delete organization').click()
        cy.get('[aria-labelledby=delete-org-dialog-title]').within(() => {
            cy.contains('button', 'Delete organization').should('be.disabled')
            cy.checkAccessibility()
            cy.get('input[name=confirmOrganizationName]').type(name)
            cy.contains('button', 'Delete organization').click()
        })
    }
}
