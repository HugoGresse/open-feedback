import { FeedbackApp } from '../../support/FeedbackApp'
import {
    findTextVote,
    waitForAggregatedTalkVotes,
    waitForSettledTalkVotes,
} from '../../support/firestoreEmulator'
import { stringGenerator } from '../../utils/generateString'

// The talk and its vote items in cypress/fixtures/firebase-emulators-data
const talkId = 'Hv0z6Vqnlk3FsJcx04Hc'
const booleanVoteItem = { id: 'aByfj0wwqWwIA6QN0hHO', name: 'Trop de code' }
const textVoteItemId = 'QsaKifIocXRP2IdAzMOW'
const voteTextAreaSelector = 'textarea[placeholder="Your answer"]'

// The admin signs out the anonymous users. An iframe shares the stored user
// with the page, as another tab does.
const openAdminInAnotherTab = () => {
    cy.document().then((document) => {
        const tab = document.createElement('iframe')
        tab.id = 'other-tab'
        tab.src = '/admin/'
        document.body.append(tab)
    })
    // Its sign-in form
    cy.get<HTMLIFrameElement>('#other-tab', { timeout: 15000 }).should(
        ([tab]) => {
            expect(tab.contentDocument?.body.textContent).to.match(/sign in/i)
        }
    )
}

describe('A talk page open while the user signs out in another tab', () => {
    const feedback = new FeedbackApp()

    it('stays open, without the votes of the user', () => {
        const comment = stringGenerator()
        // Its first load reloads every page open on the dev server
        cy.visit('/admin/')
        cy.clearFirebaseInstallAndAuth()
        cy.reload()
        cy.contains('Sign in', { timeout: 30000 })
        waitForSettledTalkVotes(talkId, [booleanVoteItem.id], [textVoteItemId])
        feedback.open(`2019-06-28/${talkId}`, { clearUserSession: true })
        cy.get(voteTextAreaSelector).type(comment)
        cy.contains('Save').click()
        waitForAggregatedTalkVotes(talkId, 'the comment', (votes) =>
            findTextVote(votes, textVoteItemId, comment)
        )
        cy.contains('.comments li', comment).should('contain', 'from you')

        openAdminInAnotherTab()

        cy.contains('.comments li', comment).should('not.contain', 'from you')
        // Its buttons would act on a comment of the next user
        cy.get(voteTextAreaSelector).should('have.value', '')
        cy.get('[data-testid=VoteItems]').should(
            'have.attr',
            'aria-busy',
            'false'
        )
        cy.contains(booleanVoteItem.name).click()
        cy.contains('you were signed out')
    })
})
