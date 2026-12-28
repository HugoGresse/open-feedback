import { AdminApp, VOTE_ITEM_TYPES } from '../../support/AdminApp'
import { FeedbackApp } from '../../support/FeedbackApp'
import { waitForScaleCounts } from '../../support/firestoreEmulator'
import { stringGenerator } from '../../utils/generateString'

const talkName = 'Talk with a scale'
const scaleName = 'How was the pace?'
// After the 9 default items
const position = 9

const getScaleRow = () => cy.get('li[data-testid=VoteItem]').eq(position)
const getPreview = () => getScaleRow().find('[data-testid=ScalePreview]')
const getStepText = (step: number) =>
    getScaleRow().find(`input[aria-label="Text of choice ${step}"]`)
const selectOption = (field: string, option: string) => {
    getScaleRow().find(`[role=combobox][id$="-${field}-select"]`).click()
    cy.contains('ul[role=listbox] li', option).click()
    cy.get('ul[role=listbox]').should('not.exist')
}

// The next save shows the same one
const dismissNotification = () => {
    cy.get('.MuiSnackbarContent-root button').click()
    cy.get('.MuiSnackbarContent-root').should('not.exist')
}

describe('Scale vote item', () => {
    const app = new AdminApp()
    const feedback = new FeedbackApp()

    beforeEach(() => {
        cy.clearFirebaseInstallAndAuth()
        app.open()
        app.loginIfNeeded()
        app.create(`scale ${stringGenerator()}`)
    })

    it('is set up with a preview, answered, then shown in the dashboard', () => {
        app.openTalks()
        app.addTalk(talkName)

        app.votingForm.open()
        app.votingForm.assertVoteItemLength(9)
        app.votingForm.addVoteItem(scaleName)
        app.votingForm.changeVoteItemType(
            position,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.scale
        )

        // A rating, on one row, without N/A
        getPreview().find('input[type=radio]').should('have.length', 5)
        getPreview().contains(scaleName)
        getStepText(1).should('have.value', 'Very bad')
        getPreview().should('not.contain', 'N/A')

        selectOption('best', 'The middle one')
        selectOption('steps', '3')
        getPreview().find('input[type=radio]').should('have.length', 3)
        getStepText(3).should('have.value', 'Too fast')

        // The text of each choice is mandatory
        getStepText(3).clear()
        cy.contains('Each choice needs a text')
        cy.checkAccessibility()
        cy.contains('button', 'Save').click()
        cy.contains('.MuiSnackbarContent-message', 'Not saved')
        getStepText(3).type('Way too fast')
        cy.contains('Each choice needs a text').should('not.exist')
        getPreview().contains('Way too fast')
        dismissNotification()
        app.votingForm.save()

        app.openFeedback()
        feedback.openTalkByClick(talkName)
        feedback.waitForTalkVotes()
        const getStep = (label: string) =>
            cy.get(`input[type=radio][aria-label="${label}"]`)
        const assertCounts = (counts: Record<string, number>) =>
            cy.location('pathname').then((pathname) => {
                const [eventId, , talkId] = pathname.split('/').filter(Boolean)
                return waitForScaleCounts(eventId, talkId, counts)
            })

        getStep('Way too fast').click()
        getStep('Way too fast').should('be.checked')
        assertCounts({ '3': 1 })
        // Another answer replaces the first one
        getStep('Just right').click()
        assertCounts({ '2': 1, '3': 0 })
        cy.reload()
        feedback.waitForTalkVotes()
        getStep('Just right').should('be.checked')
        cy.contains('1 vote')
        cy.checkAccessibility()

        // A second click takes it back, and so does the Delete key
        getStep('Just right').click()
        getStep('Just right').should('not.be.checked')
        assertCounts({ '2': 0, '3': 0 })
        getStep('Way too fast').click()
        assertCounts({ '2': 0, '3': 1 })
        getStep('Way too fast').trigger('keydown', { key: 'Delete' })
        getStep('Way too fast').should('not.be.checked')
        assertCounts({ '2': 0, '3': 0 })
        getStep('Too slow').click()
        assertCounts({ '1': 1, '2': 0, '3': 0 })

        // Scrolled, it goes under the header: its link gets the click, then
        // the talk list opens the only talk again
        cy.viewport(375, 200)
        getStep('Too slow').scrollIntoView()
        cy.get('header a').first().click({ scrollBehavior: false })
        getStep('Too slow').should('be.checked')
        cy.viewport(
            Cypress.config('viewportWidth'),
            Cypress.config('viewportHeight')
        )

        cy.location('pathname').then((pathname) => {
            cy.visit(`/admin/event/${pathname.split('/')[1]}/dashboard`)
        })
        cy.contains('.MuiCard-root', scaleName)
            .should('contain', talkName)
            .and(($card) => expect($card.text()).to.match(/\D0%/))
            .find('[role=img]')
            .should(
                'have.attr',
                'aria-label',
                'Too slow: 1, Just right: 0, Way too fast: 0'
            )
        cy.checkAccessibility()
    })

    it('asks before a change that hides its votes, not before a new text', () => {
        app.votingForm.open()
        app.votingForm.assertVoteItemLength(9)
        app.votingForm.addVoteItem(scaleName)
        app.votingForm.changeVoteItemType(
            position,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.scale
        )
        app.votingForm.save()
        dismissNotification()

        getStepText(1).clear().type('Awful')
        // On one row, only the first and the last texts show
        getPreview().contains('Awful')
        getPreview().should('not.contain', 'OK')
        cy.contains('Show the text of each choice').click()
        getPreview().contains('span', 'OK').should('be.visible')
        cy.checkAccessibility()
        app.votingForm.save()
        dismissNotification()

        selectOption('steps', '7')
        app.votingForm.save(true)
        getStepText(1).should('have.value', 'Awful')
        getPreview().find('input[type=radio]').should('have.length', 7)
    })

    it('moves by one row for each arrow key, although it is tall', () => {
        app.votingForm.open()
        app.votingForm.assertVoteItemLength(9)
        app.votingForm.addVoteItem(scaleName)
        app.votingForm.changeVoteItemType(
            position,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.scale
        )

        app.votingForm.getHandle(position).focus()
        app.votingForm.pressKeyOnHandle(position, 'Space')
        // The drag started: there is a copy of the item
        cy.get('li[data-testid=VoteItem]').should('have.length', position + 2)
        const keys: [key: string, passedRows: number][] = [
            ['ArrowUp', 1],
            ['ArrowUp', 2],
            ['ArrowUp', 3],
            ['ArrowDown', 2],
        ]
        for (const [key, passedRows] of keys) {
            app.votingForm.pressKeyOnHandle(position, key)
            // They made room for it
            cy.get('li[data-testid=VoteItem]').should(($rows) => {
                const movedRows = $rows
                    .toArray()
                    .slice(0, position)
                    .filter((row) => {
                        const { transform } = getComputedStyle(row)
                        return new DOMMatrix(transform).m42 > 0
                    })
                expect(movedRows).to.have.length(passedRows)
            })
        }
        app.votingForm.pressKeyOnHandle(position, 'Space')
        app.votingForm.getInput(position - 2).should('have.value', scaleName)
    })
})
