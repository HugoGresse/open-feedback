import { stringGenerator } from '../../utils/generateString'
import { FeedbackApp } from '../../support/FeedbackApp'
import {
    findTextVote,
    getAggregatedTalkVotes,
    waitForAggregatedTalkVotes,
    waitForSettledTalkVotes,
} from '../../support/firestoreEmulator'

// The talk and its text vote item in cypress/fixtures/firebase-emulators-data
const talkId = 'Hv0z6Vqnlk3FsJcx04Hc'
const textVoteItemId = 'QsaKifIocXRP2IdAzMOW'
const reportButton = 'button[aria-label="Report this comment"]'
// The contrasts can't be checked on the gradients of the dark theme
const talkUrl = `2019-06-28/${talkId}?forceColorScheme=light`

interface CallableRequest {
    data: { projectId: string; talkId: string; voteId: string }
}

// The email itself is covered by reportComment.emulator.spec.ts
const stubReport = (statusCode: number, body: object, delay = 0) =>
    cy
        .intercept('POST', '**/us-central1/reportComment', {
            statusCode,
            body,
            delay,
        })
        .as('report')

const unavailable = { error: { status: 'UNAVAILABLE', message: 'Down' } }

const inDialog = (selector: string, text: string) =>
    cy.contains(`[role=dialog] ${selector}`, text)

const clickReport = (comment: string) =>
    cy.contains('.comments li', comment).find(reportButton).click()

const closeDialog = (button: 'Cancel' | 'Close') => {
    inDialog('button', button).click()
    cy.get('[role=dialog]').should('not.exist')
}

describe('Report a comment', () => {
    const feedback = new FeedbackApp()
    const comment = stringGenerator()
    const otherComment = stringGenerator()

    const postComment = (text: string) => {
        feedback.open(talkUrl, { clearUserSession: true })
        cy.get('textarea[placeholder="Your answer"]').type(text)
        cy.contains('Save').click()
        waitForAggregatedTalkVotes(talkId, 'the comment', (votes) =>
            findTextVote(votes, textVoteItemId, text)
        )
    }

    before(() => {
        waitForSettledTalkVotes(talkId, [], [textVoteItemId])
        postComment(otherComment)
        postComment(comment)
        cy.contains('.comments li', comment)
            .should('contain', 'from you')
            .find(reportButton)
            .should('not.exist')
    })

    // Another user
    beforeEach(() => {
        feedback.open(talkUrl, { clearUserSession: true })
        clickReport(comment)
        inDialog('p', 'The organizers of the event will receive this comment')
    })

    it('sends the ids of the comment once confirmed', () => {
        stubReport(200, { result: { status: 'sent' } })
        // Its texts are transparent while it opens
        cy.get('.MuiDialog-container').should('have.css', 'opacity', '1')
        cy.checkA11yWithoutFirebaseEmulatorsWarningAndH1()
        inDialog('button', 'Report').click()

        inDialog('p', 'Thank you, the comment was reported')
        cy.get<{ request: { body: CallableRequest } }>('@report').then(
            ({ request }) => {
                const { voteId, ...ids } = request.body.data
                expect(ids).to.deep.equal({
                    projectId: Cypress.expose('firestoreTestProjectId'),
                    talkId,
                })
                getAggregatedTalkVotes(talkId).then((votes) => {
                    expect(votes[textVoteItemId]).to.have.nested.property(
                        `${voteId}.text`,
                        comment
                    )
                })
            }
        )
        closeDialog('Close')
        cy.contains('.comments li', comment)
            .find(reportButton)
            .should('have.focus')
    })

    it('sends nothing when cancelled', () => {
        stubReport(200, { result: { status: 'sent' } })
        closeDialog('Cancel')

        // A report of the cancelled dialog would come before this one
        clickReport(comment)
        inDialog('button', 'Report').click()
        inDialog('p', 'Thank you')
        cy.get('@report.all').should('have.length', 1)
    })

    for (const [status, message] of [
        ['alreadyReported', 'You have already reported this comment'],
        ['quotaReached', 'You have reached the maximum number of reports'],
    ]) {
        it(`tells when another try is useless: ${status}`, () => {
            stubReport(200, { result: { status } })
            inDialog('button', 'Report').click()
            inDialog('p', message)
            cy.contains('[role=dialog] button', 'Try again').should('not.exist')
        })
    }

    it('keeps the result of a report left for another comment', () => {
        stubReport(503, unavailable, 1000)
        inDialog('button', 'Report').click()
        closeDialog('Close')
        clickReport(otherComment)
        inDialog('p', 'The organizers of the event will receive this comment')
        closeDialog('Cancel')

        clickReport(comment)
        inDialog('p', 'The comment could not be reported')
    })

    it('offers to try again after a failure', () => {
        stubReport(503, unavailable)
        inDialog('button', 'Report').click()
        inDialog('p', 'The comment could not be reported')

        stubReport(200, { result: { status: 'sent' } })
        inDialog('button', 'Try again').click()
        inDialog('p', 'Thank you')
    })
})
