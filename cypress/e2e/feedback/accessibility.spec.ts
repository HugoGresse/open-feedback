import { updateTestProject } from '../../support/firestoreEmulator'
import { onBeforeLoadChangeNavigatorLanguages } from '../../utils/onBeforeLoadChangeNavigatorLanguages.js'

// The light mode on a desktop is checked by the specs of the pages
describe('Accessibility of the feedback app', () => {
    const projectId = Cypress.expose('firestoreTestProjectId')
    const listPath = `/${projectId}/2019-06-28`
    const talkPath = `${listPath}/Hv0z6Vqnlk3FsJcx04Hc`

    const visit = (path: string) => {
        cy.visit(path, { ...onBeforeLoadChangeNavigatorLanguages })
        cy.contains('h2', path.includes(talkPath) ? 'Un talk super bien' : /./)
    }

    it('Dark mode, on a screen wide enough to show the name of the event', () => {
        cy.viewport(1280, 1000)
        visit(`${listPath}?forceColorScheme=dark`)
        cy.checkAccessibility()
        visit(`${talkPath}?forceColorScheme=dark`)
        cy.get('textarea').type('A comment')
        cy.checkAccessibility()
        cy.get('button[aria-label*="QR"]').click()
        cy.get('dialog[open]').should('have.css', 'opacity', '1')
        cy.checkAccessibility()
    })

    it('Phone: the logo hides the name of the event, still the title', () => {
        cy.viewport(390, 800)
        visit(listPath)
        cy.get('h1').should('have.text', 'Local test project')
        cy.checkAccessibility()
        visit(talkPath)
        cy.checkAccessibility()
    })

    it('Embedded without its header', () => {
        cy.visit(`${talkPath}?hideHeader=true`)
        cy.get('textarea').should('be.visible')
        cy.get('h1').should('have.text', 'Local test project')
        cy.checkAccessibility()
    })

    describe('With the name of the event hidden', () => {
        before(() => {
            updateTestProject({ hideEventName: { booleanValue: true } })
        })
        after(() => {
            updateTestProject({ hideEventName: undefined })
        })

        it('Still has a title', () => {
            // Wide enough to show it
            cy.viewport(1280, 1000)
            visit(listPath)
            cy.get('h1')
                .should('have.text', 'Local test project')
                .invoke('outerWidth')
                .should('equal', 1)
            cy.checkAccessibility()
        })
    })
})
