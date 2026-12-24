import { stringGenerator } from '../../utils/generateString'
import { FeedbackApp } from '../../support/FeedbackApp'
import {
    findTextVote,
    waitForAggregatedTalkVotes,
    waitForSettledTalkVotes,
} from '../../support/firestoreEmulator'

// The talk and its text vote item in cypress/fixtures/firebase-emulators-data
const talkId = 'Hv0z6Vqnlk3FsJcx04Hc'
const textVoteItemId = 'QsaKifIocXRP2IdAzMOW'
const reportButton = 'button[aria-label="Report this comment"]'

interface CallableRequest {
    data: { projectId: string; voteId: string }
}

// The email itself is covered by reportComment.emulator.spec.ts
const stubReport = (statusCode: number, body: object) =>
    cy
        .intercept('POST', '**/us-central1/reportComment', { statusCode, body })
        .as('report')

describe('Report a comment', () => {
    const feedback = new FeedbackApp()
    const comment = stringGenerator()

    before(() => {
        waitForSettledTalkVotes(talkId, [], [textVoteItemId])
        feedback.open(`2019-06-28/${talkId}`, { clearUserSession: true })
        cy.get('textarea[placeholder="Your answer"]').type(comment)
        cy.contains('Save').click()
        waitForAggregatedTalkVotes(talkId, 'the comment', (votes) =>
            findTextVote(votes, textVoteItemId, comment)
        )
        cy.contains('.comments li', comment)
            .should('contain', 'from you')
            .find(reportButton)
            .should('not.exist')
    })

    // Another user
    beforeEach(() => {
        feedback.open(`2019-06-28/${talkId}`, { clearUserSession: true })
        cy.contains('.comments li', comment).find(reportButton).click()
        cy.get('[role=dialog]').should('contain', 'Report this comment?')
    })

    it('sends the ids of the comment once confirmed', () => {
        stubReport(200, { result: { status: 'sent' } })
        cy.checkA11yWithoutFirebaseEmulatorsWarningAndH1()
        cy.contains('[role=dialog] button', 'Report').click()

        cy.contains('[role=dialog]', 'Thank you, the comment was reported')
        cy.get<{ request: { body: CallableRequest } }>('@report').then(
            ({ request }) => {
                expect(Object.keys(request.body.data)).to.have.members([
                    'projectId',
                    'voteId',
                ])
            }
        )
        cy.contains('[role=dialog] button', 'Close').click()
        cy.get('[role=dialog]').should('not.exist')
        cy.contains('.comments li', comment)
            .find(reportButton)
            .should('have.focus')
    })

    it('sends nothing when cancelled', () => {
        cy.intercept('POST', '**/us-central1/reportComment', () => {
            throw new Error('Reported without confirmation')
        })
        cy.contains('[role=dialog] button', 'Cancel').click()
        cy.get('[role=dialog]').should('not.exist')
    })

    it('tells when the user already reported the comment', () => {
        stubReport(200, { result: { status: 'alreadyReported' } })
        cy.contains('[role=dialog] button', 'Report').click()
        cy.contains('[role=dialog]', 'You have already reported this comment')
    })

    it('offers to try again after a failure', () => {
        stubReport(503, { error: { status: 'UNAVAILABLE', message: 'Down' } })
        cy.contains('[role=dialog] button', 'Report').click()
        cy.contains('[role=dialog]', 'The comment could not be reported')

        stubReport(200, { result: { status: 'sent' } })
        cy.contains('[role=dialog] button', 'Try again').click()
        cy.contains('[role=dialog]', 'Thank you')
    })
})
