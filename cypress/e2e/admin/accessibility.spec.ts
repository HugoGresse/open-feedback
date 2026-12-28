import { AdminApp } from '../../support/AdminApp'
import {
    addComments,
    addTalks,
    removeApiKey,
    removeComments,
    removeTalks,
    removeVoteSummary,
} from '../../support/firestoreEmulator'
import { stringGenerator } from '../../utils/generateString'
import { onBeforeLoadChangeNavigatorLanguages } from '../../utils/onBeforeLoadChangeNavigatorLanguages.js'

// Opens the pages, the menus and the dialogs that the other specs do not. The
// event of the test data has something to show on each of them, once it has
// comments. The other specs read it too: what is saved here is removed after.
describe('Accessibility of the admin', () => {
    const projectId = Cypress.expose('firestoreTestProjectId')
    const talkId = 'L4lzOeskuLQpmJ4UqxVU'
    const talkTitle = 'Vue > React, this is why'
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
    after(() => {
        removeApiKey()
    })

    it('Sign-in, new account and email to verify', () => {
        cy.visit('/admin', { ...onBeforeLoadChangeNavigatorLanguages })
        // The first page of the suite: Vite has not transformed its files yet
        cy.contains('button', 'Sign in with email', { timeout: 20_000 })
        cy.checkAccessibility()

        cy.contains('button', 'Sign in with email').click()
        cy.get('input[type=email]').type(`${stringGenerator()}@example.com`)
        cy.checkAccessibility()
        cy.contains('button', 'Next').click()
        cy.get('input[type=password]').should('be.visible')
        cy.checkAccessibility()

        cy.contains('button', 'Create account').click()
        cy.get('input[autocomplete=name]').type('Not verified')
        cy.get('input[type=password]').type('azerty')
        cy.checkAccessibility()
        cy.contains('button', 'Save').click()
        cy.contains('User not verified')
        cy.checkAccessibility()
    })

    it('Event list, new organization and new event', () => {
        visit('/admin?inviteId=doesnotexist')
        checkDialog('Invitation')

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
        cy.get('input[value=jsonimport]').check()
        cy.contains('button', 'Continue').click()
        cy.get('#jsonText').should('be.visible')
        cy.checkAccessibility()

        cy.contains('button', 'Back').click()
        cy.get('input[value=hoverboardv2]').check()
        cy.contains('button', 'Continue').click()
        cy.get('input[name=apiKey]').should('be.visible')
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
            // Kept 15 minutes, it may have been made before the comments
            removeVoteSummary()
        })
        after(() => {
            removeComments(
                talkId,
                comments.map(({ id }) => id)
            )
            removeVoteSummary()
        })

        it('Dashboard, menus and QR code', () => {
            visitEvent('dashboard')
            cy.contains('Most voted')
            // The first votes summary waits for its function to start
            cy.get('main [aria-label^="Votes per hour,"]', {
                timeout: 20_000,
            }).should('exist')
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

            // Asked because it has comments, a talk without votes is deleted at once
            cy.get(`button[aria-label="Delete ${talkTitle}"]`).click()
            checkDialog(talkTitle)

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
                `button[aria-label="Delete ${talkTitle}"]`,
                talkTitle
            )
            assertFocusComesBack(
                'button[aria-label="Edit Un talk super bien"]',
                'Title'
            )

            visitEvent('setting/event')
            assertFocusComesBack('#logoUrl-button', 'Upload image')

            // The calendar opens with the keyboard, not each time the focus goes
            // through the field
            cy.get('input[name=restrictVoteRange]').check()
            cy.get('input[name=voteStartTime]').focus()
            cy.get('.MuiPickerPopper-root').should('not.exist')
            cy.press(Cypress.Keyboard.Keys.ENTER)
            cy.get('.MuiPickerPopper-root').should('be.visible')
            cy.focused().closest('.MuiPickerPopper-root').should('exist')
            cy.press(Cypress.Keyboard.Keys.ESC)
            cy.get('.MuiPickerPopper-root').should('not.exist')
            cy.get('input[name=voteStartTime]').should('have.focus')

            // Once the color is picked, the focus comes back to its new swatch
            cy.get('#chipColors button').first().focus().click()
            cy.contains('[role=dialog]', 'Choose').find('input').first().clear()
            cy.get('[role=dialog] input').first().type('#123456')
            cy.contains('[role=dialog] button', 'Pick').click()
            cy.get('[role=dialog]').should('not.exist')
            cy.get('button[aria-label$="#123456"]').should('have.focus')

            visit('/admin')
            cy.contains('Create a new event').click()
            cy.get('input[name=name]').should('have.focus').type('Not saved')
            cy.contains('button', 'Continue').click()
            cy.contains('h2', 'How do you want to load your data?').should(
                'have.focus'
            )
            cy.get('button[aria-label="Close"]').click()
            cy.contains('button', 'Create a new event').should('have.focus')

            cy.focused().click()
            cy.get('input[name=name]').should('have.focus')
            cy.press(Cypress.Keyboard.Keys.ESC)
            cy.get('input[name=name]').should('not.exist')
            cy.contains('button', 'Create a new event').should('have.focus')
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

    describe('The focus stays in the page after a removal', () => {
        const talks = ['a', 'b', 'c'].map((letter) => ({
            id: `a11y-talk-${letter}`,
            title: `Removed talk ${letter}`,
        }))
        const [first, second, third] = talks
        const comment = { id: 'a11y-removed', text: 'On a removed talk' }

        before(() => {
            addComments(second.id, [comment])
            removeVoteSummary()
        })
        // Before each attempt: the test of the talks removes them
        beforeEach(() => addTalks(talks))
        after(() => {
            removeTalks(talks.map(({ id }) => id))
            removeComments(second.id, [comment.id])
            removeVoteSummary()
        })

        it('Pages of the dashboard lists', () => {
            visitEvent('dashboard')
            // The button of the next page is gone on the last one
            cy.contains('.MuiCard-root', 'Least voted').within(() => {
                cy.contains('span', /^1\/2$/)
                cy.get('button[aria-label="Next page"]').focus().click()
                cy.contains('span', /^2\/2$/)
                cy.get('button[aria-label="Previous page"]')
                    .should('have.focus')
                    .click()
                cy.get('button[aria-label="Next page"]').should('have.focus')
            })
        })

        it('Talks', () => {
            visitEvent('talks')
            cy.get('input[aria-label="Search"]').type('Removed talk')
            cy.get('main li button[aria-label^="Delete"]').should(
                'have.length',
                3
            )

            // Without votes: at once. Then with the dialog.
            cy.get(`button[aria-label="Delete ${first.title}"]`).focus().click()
            cy.get(`button[aria-label="Edit ${second.title}"]`).should(
                'have.focus'
            )
            cy.get(`button[aria-label="Delete ${second.title}"]`)
                .focus()
                .click()
            cy.contains('[role=dialog] button', 'Delete').click()
            cy.get('[role=dialog]').should('not.exist')
            cy.get(`button[aria-label="Edit ${third.title}"]`).should(
                'have.focus'
            )
            cy.get(`button[aria-label="Delete ${third.title}"]`).focus().click()
            cy.contains('main button', 'Add talks').should('have.focus')
        })

        it('Speakers, colors and vote items', () => {
            const app = new AdminApp()
            visit('/admin')
            app.create(`Focus ${stringGenerator()}`)

            cy.contains('a', 'Speakers').click()
            for (const name of ['Ada', 'Grace']) {
                cy.contains('main button', 'Add speaker').click()
                cy.get('input[name=name]').type(name)
                cy.get('button[type=submit]').first().click()
                cy.get('[role=dialog]').should('not.exist')
            }
            cy.get('button[aria-label="Delete Ada"]').focus().click()
            cy.get('button[aria-label="Edit Grace"]').should('have.focus')

            // Asked because a talk has this speaker
            cy.contains('main button', 'Add speaker').click()
            cy.get('input[name=name]').type('Joan')
            cy.get('button[type=submit]').first().click()
            cy.get('[role=dialog]').should('not.exist')
            cy.contains('a', 'Talks').click()
            app.addTalk('Linked talk', undefined, undefined, {}, {}, [
                { typeForAutoComplete: 'Joan', useFirstFromAutoComplete: true },
            ])
            cy.get('[role=dialog]').should('not.exist')
            cy.contains('a', 'Speakers').click()
            cy.get('button[aria-label="Delete Joan"]').focus().click()
            cy.contains('[role=dialog]', 'Linked talk')
                .contains('button', 'Remove speaker')
                .click()
            cy.get('[role=dialog]').should('not.exist')
            cy.get('button[aria-label="Edit Grace"]').should('have.focus')

            cy.contains('a', 'Users').click()
            cy.contains('main button', 'Add a user').as('addUser').click()
            cy.get('input[id=email]').type('invited@example.com')
            cy.get('button[type=submit]').first().click()
            cy.get('[role=dialog]').should('not.exist')
            cy.get('button[aria-label^="Cancel the invitation"]')
                .focus()
                .click()
            cy.get('@addUser').should('have.focus')

            app.votingForm.open()
            app.votingForm.assertVoteItemLength(9)
            cy.get('li[data-testid=VoteItem] button[aria-label^="Delete"]')
                .eq(3)
                .focus()
                .click()
            app.votingForm.assertVoteItemLength(8)
            app.votingForm.getHandle(3).closest('li').should('have.focus')

            cy.contains('a', 'Event & Theme').click()
            // A new event has one color, the add button is the last one
            cy.get('#chipColors button').should('have.length', 2)
            cy.get('button[aria-label="Add a new chip color"]').click()
            cy.get('#chipColors button').should('have.length', 3)
            for (const lastColor of [1, 0]) {
                cy.get('#chipColors button').eq(lastColor).focus().click()
                cy.contains('[role=dialog] button', 'Delete').click()
                cy.get('[role=dialog]').should('not.exist')
                cy.get('#chipColors button')
                    .should('have.length', lastColor + 1)
                    .first()
                    .should('have.focus')
            }
        })
    })

    it('The color picker works with the keyboard', () => {
        visitEvent('setting/event')
        cy.get('#chipColors button').first().click()
        cy.get('[role=slider][aria-label="Hue"]')
            .focus()
            .invoke('attr', 'aria-valuenow')
            .then((hue) => {
                cy.press(Cypress.Keyboard.Keys.RIGHT)
                cy.focused()
                    .should('have.css', 'outline-style', 'solid')
                    .invoke('attr', 'aria-valuenow')
                    .should('match', /^\d+$/)
                    .and('not.equal', hue)
            })
        cy.get('[role=slider][aria-label^="Saturation"]')
            .invoke('attr', 'aria-valuetext')
            .should('match', /^Saturation \d+%, brightness \d+%$/)
        cy.checkAccessibility()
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

    it('Integration, the focus goes to the first key', () => {
        removeApiKey()
        visitEvent('setting/integration')
        cy.contains('main button', 'Generate')
        cy.checkAccessibility()

        cy.contains('main button', 'Generate').focus().click()
        cy.get('main input[readonly]').should('have.focus')
        cy.checkAccessibility()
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
