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

    const openTalk = (options?: { clearUserSession: boolean }) => {
        feedback.open(`2019-06-28/${talkId}`, options)
        feedback.waitForTalkVotes()
    }

    const saveComment = (comment: string) => {
        // The organizer has a comment already when the test runs again
        cy.get(voteTextAreaSelector).clear()
        cy.get(voteTextAreaSelector).type(comment)
        cy.contains('button', /save|update/i).click()
        waitForAggregatedTalkVotes(talkId, 'the comment', (votes) =>
            findTextVote(votes, textVoteItemId, comment)
        )
        cy.contains('.comments li', comment).should('contain', 'from you')
    }

    it('shows the comment of the next user, not the one of the former', () => {
        const organizerComment = stringGenerator()
        const comment = stringGenerator()
        waitForSettledTalkVotes(talkId, [booleanVoteItem.id], [textVoteItemId])

        // Its first load reloads every page open on the dev server
        cy.visit('/admin/')
        cy.clearFirebaseInstallAndAuth()
        cy.reload()
        cy.get('.fakeLogin', { timeout: 30000 }).click()
        // Signed in, or the talk page would sign in anonymously
        cy.getCookie('isLoggedIn').should('have.property', 'value', 'true')
        openTalk()
        saveComment(organizerComment)

        openTalk({ clearUserSession: true })
        cy.get(voteTextAreaSelector).should('have.value', '')
        saveComment(comment)

        openAdminInAnotherTab()

        cy.contains('.comments li', comment).should('not.contain', 'from you')
        // Its buttons would act on the comment of the next user
        cy.get(voteTextAreaSelector).should('have.value', '')
        cy.get('[data-testid=VoteItems]').should(
            'have.attr',
            'aria-busy',
            'false'
        )
        cy.contains(booleanVoteItem.name).click()
        cy.contains('you were signed out')

        // Its page reloads once it signed out the user
        cy.get<HTMLIFrameElement>('#other-tab')
            .should(([tab]) => {
                expect(tab.contentDocument?.querySelector('.fakeLogin')).to
                    .exist
            })
            .then(([tab]) => {
                tab.contentDocument
                    ?.querySelector<HTMLButtonElement>('.fakeLogin')
                    ?.click()
            })
        cy.get(voteTextAreaSelector).should('have.value', organizerComment)
        cy.contains('.comments li', organizerComment).should(
            'contain',
            'from you'
        )
    })
})
