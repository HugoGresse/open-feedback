import { addComments, removeComments } from '../../support/firestoreEmulator'
import { onBeforeLoadChangeNavigatorLanguages } from '../../utils/onBeforeLoadChangeNavigatorLanguages.js'

// Opens the pages, the menus and the dialogs that the other specs do not. The
// event of the test data has something to show on each of them: nothing is
// saved here, the other specs read it too.
describe('Accessibility of the admin', () => {
    const projectId = Cypress.expose('firestoreTestProjectId')
    const talkId = 'L4lzOeskuLQpmJ4UqxVU'
    const comments = [
        { id: 'a11y-short', text: 'A short comment to moderate' },
        { id: 'a11y-long', text: 'A long comment to moderate. '.repeat(12) },
        { id: 'a11y-hidden', text: 'A hidden comment', isHidden: true },
    ]

    const visit = (path: string) => {
        cy.visit(path, { ...onBeforeLoadChangeNavigatorLanguages })
        cy.clickOnFakeLoginButtonIfVisible()
    }
    const visitEvent = (path: string) =>
        visit(`/admin/event/${projectId}/${path}/`)

    /** Waits for the dialog, checks it, closes it. */
    const checkDialog = (content: string | RegExp) => {
        cy.contains('[role=dialog]', content).should('be.visible')
        cy.checkAccessibility()
        cy.get('body').type('{esc}')
        cy.get('[role=dialog]').should('not.exist')
    }

    beforeEach(() => {
        cy.clearFirebaseInstallAndAuth()
    })

    it('Sign-in', () => {
        cy.visit('/admin', { ...onBeforeLoadChangeNavigatorLanguages })
        cy.contains('button', 'Sign in with email')
        cy.checkAccessibility()

        cy.contains('button', 'Sign in with email').click()
        cy.get('input[type=email]').should('be.visible')
        cy.checkAccessibility()
    })

    it('Event list, new organization and new event', () => {
        visit('/admin')
        cy.contains('New organization').click()
        checkDialog('New organization')

        cy.contains('Create a new event').click()
        cy.get('input[name=name]').should('be.visible')
        cy.contains('button', 'Continue').click()
        cy.get('#name-error').should('be.visible')
        cy.checkAccessibility()

        cy.get('input[name=name]').type('Not saved')
        cy.contains('button', 'Continue').click()
        cy.get('input[value=jsonurl]').check()
        cy.contains('button', 'Continue').click()
        cy.get('input[name=jsonUrl]').should('be.visible')
        cy.checkAccessibility()

        cy.contains('button', 'Back').click()
        cy.get('input[value=hoverboardv2]').check()
        cy.contains('button', 'Continue').click()
        cy.get('input[name=apiKey]').should('be.visible')
        cy.checkAccessibility()
    })

    it('Dashboard, menus and QR code', () => {
        visitEvent('dashboard')
        cy.contains('Most voted')
        cy.checkAccessibility()

        cy.contains('header button', 'Local test project').click()
        cy.get('[role=menu]').should('be.visible')
        cy.checkAccessibility()
        cy.get('body').type('{esc}')
        cy.get('[role=menu]:visible').should('not.exist')

        cy.get('button[aria-label="Help"]').click()
        cy.get('[role=menu]').should('be.visible')
        cy.checkAccessibility()
        cy.get('body').type('{esc}')
        cy.get('[role=menu]:visible').should('not.exist')

        cy.get('button[aria-label="QR code of the event"]').click()
        cy.get('dialog[open]').should('have.css', 'opacity', '1')
        cy.checkAccessibility()
    })

    it('Talks', () => {
        visitEvent('talks')
        cy.contains('Un talk super bien')
        cy.checkAccessibility()

        cy.get('button[aria-label="Delete Un talk super bien"]').click()
        checkDialog('Un talk super bien')

        cy.get('button[aria-label="Edit Un talk super bien"]').click()
        cy.contains('[role=dialog]', 'Edit').should('be.visible')
        cy.get('input[id=speakers]').click()
        cy.get('#speakers-listbox').should('be.visible')
        cy.checkAccessibility()
        cy.get('input[id=speakers]').type('{esc}')

        cy.get('input[name=startTime]').parent().click()
        cy.get('.MuiPickerPopper-root').should('be.visible')
        cy.checkAccessibility()
    })

    it('Speakers', () => {
        visitEvent('speakers')
        cy.contains('Pierre')
        cy.checkAccessibility()

        cy.get('button[aria-label^="Delete Pierre"]').click()
        checkDialog('Speaker linked to existing talk')

        cy.get('button[aria-label^="Edit Pierre"]').click()
        cy.get('.addImage').click()
        cy.get('#uploadImage').should('be.visible')
        cy.checkAccessibility()
    })

    describe('With comments', () => {
        before(() => {
            addComments(talkId, comments)
        })
        after(() => {
            removeComments(comments.map(({ id }) => id))
        })

        it('Moderation', () => {
            visitEvent('moderation')
            cy.contains(comments[0].text)
            cy.contains('button', /hidden/i).click()
            cy.contains(comments[2].text).should('be.visible')
            cy.checkAccessibility()

            cy.contains('button', 'Read more').click()
            checkDialog('A long comment')
        })
    })

    it('Setup', () => {
        visitEvent('setting/setup')
        cy.get('#languages').click()
        cy.get('#languages-listbox').should('be.visible')
        cy.checkAccessibility()
        cy.get('#languages').type('{esc}')

        for (const button of [/^Delete/, /^Reset/, /^Import/]) {
            cy.contains('main button', button).click()
            checkDialog(/./)
        }
    })

    it('Users', () => {
        visitEvent('setting/users')
        cy.contains('button', 'Add a user').click()
        cy.contains('h2', 'Add a user').should('be.visible')
        cy.checkAccessibility()
    })

    it('Integration', () => {
        visitEvent('setting/integration')
        cy.contains('main button', /Generate|Rotate/)
        cy.checkAccessibility()
    })

    it('The focus comes back from the dialogs, and goes to the next step', () => {
        /** Opens a dialog from the button, closes it with Escape. */
        const assertFocusComesBack = (button: string, dialog: string) => {
            cy.get(button).focus().click()
            cy.contains('[role=dialog]', dialog).should('be.visible')
            cy.get('[role=dialog]').trigger('keydown', { key: 'Escape' })
            cy.get('[role=dialog]').should('not.exist')
            cy.get(button).should('have.focus')
        }

        visitEvent('talks')
        assertFocusComesBack(
            'button[aria-label="Delete Un talk super bien"]',
            'Un talk super bien'
        )
        assertFocusComesBack(
            'button[aria-label="Edit Un talk super bien"]',
            'Title'
        )

        visitEvent('setting/event')
        assertFocusComesBack('#logoUrl-button', 'Upload image')

        // The dates are typed: their picker only opens on a click
        cy.get('input[name=restrictVoteRange]').check()
        cy.get('[role=spinbutton]').first().focus()
        cy.get('[role=spinbutton]').first().should('have.focus')
        cy.get('.MuiPickerPopper-root').should('not.exist')

        visit('/admin')
        cy.contains('Create a new event').click()
        cy.get('input[name=name]').should('have.focus').type('Not saved')
        cy.contains('button', 'Continue').click()
        cy.contains('h2', 'How do you want to load your data?').should(
            'have.focus'
        )
        cy.get('button[aria-label="Close"]').click()
        cy.contains('button', 'Create a new event').should('have.focus')
    })

    it('Page not found', () => {
        visit('/admin/event/doesnotexist/dashboard/')
        cy.contains('h1', '404')
        cy.checkAccessibility()
    })

    it('Event list and side menu of a phone', () => {
        cy.viewport(390, 800)
        visit('/admin')
        cy.contains('Local test project')
        cy.checkAccessibility()

        visitEvent('talks')
        cy.contains('Un talk super bien')
        cy.checkAccessibility()

        cy.get('button[aria-label="Open the menu"]').click()
        cy.contains('a', 'Dashboard').should('be.visible')
        cy.checkAccessibility()
    })
})
