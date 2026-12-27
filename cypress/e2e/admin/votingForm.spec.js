import { stringGenerator } from '../../utils/generateString'
import { AdminApp, VOTE_ITEM_TYPES } from '../../support/AdminApp'
import { FeedbackApp } from '../../support/FeedbackApp'

describe('Test voting form edition', function () {
    const data = {
        projectName: `votingform ${stringGenerator()}`,
        talk1Name: 'Ttitle1',
        voteItem1: stringGenerator(),
        voteItemTitle: stringGenerator(),
    }

    const app = new AdminApp()
    const feedback = new FeedbackApp()

    beforeEach(() => {
        cy.clearFirebaseInstallAndAuth()
        app.open()
        app.loginIfNeeded()
    })

    it('Add vote item, change type, re-order, delete some', function () {
        app.create(data.projectName)
        app.openTalks()
        app.addTalk(data.talk1Name)

        app.votingForm.open()

        app.votingForm.assertVoteItemLength(9)
        app.votingForm.addVoteItem(data.voteItem1)
        app.votingForm.assertVoteItemLength(10)

        app.votingForm.addVoteItem(data.voteItemTitle)
        app.votingForm.addVoteItem(stringGenerator())
        app.votingForm.assertVoteItemLength(12)
        app.votingForm.changeVoteItemType(
            10,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.title
        )
        app.votingForm.changeVoteItemType(
            11,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.separator
        )

        app.votingForm.assertVoteItem(0, 'Fun 😃', VOTE_ITEM_TYPES.chip)
        const newFunItemPosition = 2
        app.votingForm.moveVoteItem(0, newFunItemPosition)
        app.votingForm.assertVoteItem(
            0,
            "I've learned a lot 🤓",
            VOTE_ITEM_TYPES.chip
        )
        app.votingForm.assertVoteItem(
            newFunItemPosition,
            'Fun 😃',
            VOTE_ITEM_TYPES.chip
        )
        app.votingForm.changeVoteItemType(
            0,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.text
        )
        app.votingForm.removeVoteItem(6)
        cy.checkAccessibility()

        app.votingForm.save(true)

        app.openFeedback()

        feedback.openTalkByClick(data.talk1Name)
        feedback.assertVoteItem(
            0,
            "I've learned a lot 🤓",
            VOTE_ITEM_TYPES.text
        )
        feedback.assertVoteItem(
            newFunItemPosition,
            'Fun 😃',
            VOTE_ITEM_TYPES.chip
        )
        feedback.assertVoteItem(8, data.voteItem1, VOTE_ITEM_TYPES.chip)
        feedback.assertVoteItem(9, data.voteItemTitle, VOTE_ITEM_TYPES.title)
        feedback.assertVoteItem(10, null, VOTE_ITEM_TYPES.separator)
    })

    it('Drag an item after editing one far below it', function () {
        // The list scrolls: the first and the last items do not fit together
        cy.viewport(1000, 600)
        app.create(data.projectName)
        app.votingForm.open()

        app.votingForm.assertVoteItemLength(9)
        app.votingForm.addVoteItem(data.voteItem1)
        app.votingForm.getInput(9).should('have.focus')

        // moveVoteItem fails when the list scrolls back to the edited item
        app.votingForm.moveVoteItem(0, 2)
        app.votingForm.assertVoteItem(2, 'Fun 😃', VOTE_ITEM_TYPES.chip)
        // Neither the edited item, nor the handle: Enter would move the item again
        cy.focused().should('not.exist')
    })

    it('Move an unnamed item with the keyboard, the handle keeps the focus', function () {
        app.create(data.projectName)
        app.votingForm.open()

        app.votingForm.assertVoteItemLength(9)
        cy.contains('New item').click()
        app.votingForm.getInput(9).should('have.focus')

        app.votingForm.getHandle(9).focus()
        app.votingForm.pressKeyOnHandle(9, 'Space')
        // The drag started: there is a copy of the item, without the focus
        app.votingForm.assertVoteItemLength(11)
        app.votingForm.getHandle(9).should('have.focus')
        cy.get('[aria-live=assertive]').should(
            'have.text',
            'Chip picked up, position 10 of 10'
        )

        app.votingForm.pressKeyOnHandle(9, 'ArrowUp')
        // The row above made room for the item
        cy.get('li[data-testid=VoteItem]')
            .eq(8)
            .should(($row) => {
                const { transform } = getComputedStyle($row[0])
                expect(new DOMMatrix(transform).m42).to.be.greaterThan(0)
            })
        cy.get('[aria-live=assertive]').should(
            'have.text',
            'Chip: position 9 of 10'
        )
        app.votingForm.pressKeyOnHandle(9, 'Space')
        app.votingForm.assertVoteItemLength(10)
        cy.get('[aria-live=assertive]').should(
            'have.text',
            'Chip dropped, position 9 of 10'
        )
        app.votingForm.getInput(8).should('have.value', '')
        // Ready to move the item again
        app.votingForm.getHandle(8).should('have.focus')
    })

    it('Enter goes to the next language, the next item, then adds one', function () {
        app.create(data.projectName)
        app.settings.open()
        app.settings.addLanguage('Deutsch - German - de')
        app.settings.addLanguage('Français - French - fr')

        app.votingForm.open()
        app.votingForm.assertVoteItemLength(27)

        app.votingForm.getInput(7).type('{enter}')
        app.votingForm.getInput(7, 1).should('have.focus').type('{enter}')
        app.votingForm.getInput(7, 2).should('have.focus').type('{enter}')
        app.votingForm.getInput(8).should('have.focus').type('{enter}')
        app.votingForm.getInput(8, 1).should('have.focus').type('{enter}')
        app.votingForm.getInput(8, 2).should('have.focus').type('{enter}')

        app.votingForm.assertVoteItemLength(30)
        app.votingForm.getInput(9).should('have.focus').type(data.voteItem1)
        app.votingForm.assertVoteItem(9, data.voteItem1, VOTE_ITEM_TYPES.chip)
    })

    it('Enter skips the separators, and adds an item after the last one', function () {
        app.create(data.projectName)
        app.votingForm.open()

        app.votingForm.assertVoteItemLength(9)
        app.votingForm.changeVoteItemType(
            7,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.separator
        )
        app.votingForm.getInput(6).type('{enter}')
        app.votingForm.getInput(8).should('have.focus')

        app.votingForm.changeVoteItemType(
            8,
            VOTE_ITEM_TYPES.text,
            VOTE_ITEM_TYPES.separator
        )
        app.votingForm.getInput(6).type('{enter}')
        app.votingForm.assertVoteItemLength(10)
        app.votingForm.getInput(9).should('have.focus').type(data.voteItem1)
        app.votingForm.assertVoteItem(9, data.voteItem1, VOTE_ITEM_TYPES.chip)
    })

    it('Changed to a separator and back, an item has no name left', function () {
        app.create(data.projectName)
        app.votingForm.open()

        app.votingForm.assertVoteItemLength(9)
        app.votingForm.addVoteItem(data.voteItem1)
        app.votingForm.changeVoteItemType(
            9,
            VOTE_ITEM_TYPES.chip,
            VOTE_ITEM_TYPES.separator
        )
        app.votingForm.assertVoteItem(9, '', VOTE_ITEM_TYPES.separator)
        app.votingForm.changeVoteItemType(
            9,
            VOTE_ITEM_TYPES.separator,
            VOTE_ITEM_TYPES.chip
        )
        // Saving drops the items without a name: it must not look named
        app.votingForm.assertVoteItem(9, '', VOTE_ITEM_TYPES.chip)

        app.votingForm.getInput(9).type(data.voteItem1)
        app.votingForm.save()
        app.votingForm.assertVoteItemLength(10)
        app.votingForm.assertVoteItem(9, data.voteItem1, VOTE_ITEM_TYPES.chip)
    })

    it('Keep an item added while the form is saving', function () {
        app.create(data.projectName)
        app.votingForm.open()

        app.votingForm.assertVoteItemLength(9)
        app.votingForm.getNewItemButton().then(($newItem) => {
            // Both in the same task: the save can't end before the second click
            cy.contains('button', 'Save').then(($save) => {
                $save[0].click()
                $newItem[0].click()
            })
        })
        cy.get('.MuiSnackbarContent-message').should(
            'contain',
            'Voting form saved'
        )
        app.votingForm.assertVoteItemLength(10)
        app.votingForm.getInput(9).should('have.focus')
    })

    it('Escape cancels a drag without closing the organization', function () {
        app.organization.newOrganization(
            `votingformOrganization ${stringGenerator()}`
        )
        app.organization.openVotingForm()

        app.votingForm.assertVoteItemLength(9)
        app.votingForm.addVoteItem(data.voteItem1)
        app.votingForm.assertVoteItemLength(10)

        const assertDragCanceled = () => {
            // The copy of the dragged item is gone
            app.votingForm.assertVoteItemLength(10)
            app.votingForm.assertVoteItem(
                9,
                data.voteItem1,
                VOTE_ITEM_TYPES.chip
            )
        }

        app.votingForm.getHandle(9).focus()
        app.votingForm.pressKeyOnHandle(9, 'Space')
        app.votingForm.assertVoteItemLength(11)
        app.votingForm.pressKeyOnHandle(9, 'ArrowUp')
        app.votingForm.pressKeyOnHandle(9, 'Escape')
        assertDragCanceled()
        // The key is held: it must not close the window once the drag is over
        app.votingForm.pressKeyOnHandle(9, 'Escape', { repeat: true })
        app.votingForm.assertVoteItemLength(10)

        // Safari does not give the focus to a pressed button: the key goes to
        // the window
        app.votingForm.pickUpVoteItem(9)
        app.votingForm.assertVoteItemLength(11)
        app.organization.getWindow().trigger('keydown', {
            eventConstructor: 'KeyboardEvent',
            key: 'Escape',
            code: 'Escape',
            force: true,
            scrollBehavior: false,
        })
        assertDragCanceled()

        // Without a drag, Escape still closes it
        app.votingForm.pressKeyOnHandle(9, 'Escape')
        app.organization.getWindow().should('not.exist')
        cy.location('pathname').should('not.contain', '/org/')
    })

    it('Reset voting form to default', function () {
        app.create(data.projectName)
        app.openTalks()
        app.addTalk(data.talk1Name)

        app.votingForm.open()

        app.votingForm.assertVoteItemLength(9)
        app.votingForm.removeVoteItem(0)
        app.votingForm.removeVoteItem(0)
        app.votingForm.removeVoteItem(0)
        app.votingForm.removeVoteItem(0)
        app.votingForm.removeVoteItem(0)
        app.votingForm.assertVoteItemLength(4)

        app.votingForm.save(true)
        app.votingForm.reset()

        app.votingForm.assertVoteItem(0, 'Fun 😃', VOTE_ITEM_TYPES.chip)
        app.votingForm.assertVoteItem(
            1,
            "I've learned a lot 🤓",
            VOTE_ITEM_TYPES.chip
        )

        app.openFeedback()

        feedback.openTalkByClick(data.talk1Name)
        feedback.assertVoteItem(0, 'Fun 😃', VOTE_ITEM_TYPES.chip)
        feedback.assertVoteItem(
            1,
            "I've learned a lot 🤓",
            VOTE_ITEM_TYPES.chip
        )
    })

    it('Additional voting form languages', function () {
        app.create(data.projectName)
        app.openTalks()
        app.addTalk(data.talk1Name)

        app.settings.open()
        app.settings.addLanguage('Deutsch - German - de')

        const langLabel =
            'Deutsch (de) - You can edit the languages from the Event & Theme page'

        app.votingForm.open()
        app.votingForm.assertVoteItemLength(18, langLabel)
        app.votingForm.addVoteItemWithLang(
            'English name',
            'Test deutsch',
            langLabel
        )
        app.votingForm.save(false, true)
        cy.get('#content').scrollTo(0, 500)
        app.votingForm.assertVoteItem(9, 'English name', VOTE_ITEM_TYPES.chip)
        app.votingForm.assertVoteItem(
            9,
            'Test deutsch',
            VOTE_ITEM_TYPES.chip,
            1
        )

        cy.get('#content').scrollTo(0, -500)
        app.votingForm.clickOnAdditionalLangTip()
        app.settings.assertSettingsDisplayed()
    })
})
