import { COMMENT_MAX_LENGTH } from '../../../src/core/contants'
import { stringGenerator } from '../../utils/generateString'
import { FeedbackApp } from '../../support/FeedbackApp'
import { VOTE_ITEM_TYPES } from '../../support/AdminApp.VotingForm'
import {
    booleanVoteCount,
    findTextVote,
    findTextVoteId,
    getAggregatedTalkVotes,
    resetComment,
    saveUserVote,
    updateTestProject,
    waitForAggregatedTalkVotes,
    waitForSettledTalkVotes,
    waitForUserVoteDate,
} from '../../support/firestoreEmulator'

// The talk and its vote items in cypress/fixtures/firebase-emulators-data
const talkId = 'Hv0z6Vqnlk3FsJcx04Hc'
const talkUrl = `2019-06-28/${talkId}`
const booleanVoteItem = { id: 'aByfj0wwqWwIA6QN0hHO', name: 'Trop de code' }
const textVoteItemId = 'QsaKifIocXRP2IdAzMOW'
const voteTextAreaSelector = 'textarea[placeholder="Your answer"]'

// Each test waits for the aggregation of its votes before it ends, see
// firestoreEmulator.ts, and for the votes of an earlier failed attempt before
// the page loads the talk: it starts from settled counts.
const waitForAggregatedVotes = (description, isReached) =>
    waitForAggregatedTalkVotes(talkId, description, isReached)

const waitForSettledVotes = () =>
    waitForSettledTalkVotes(talkId, [booleanVoteItem.id], [textVoteItemId])

const isBooleanVoteCount = (votes, count) =>
    booleanVoteCount(votes, booleanVoteItem.id) === count

// The boolean vote count the page shows, once it loaded the talk votes
const readBooleanVoteCount = () =>
    getAggregatedTalkVotes(talkId).then((votes) => {
        const count = booleanVoteCount(votes, booleanVoteItem.id)
        cy.voteCount(booleanVoteItem.name).should('equal', count)
        return cy.wrap(count)
    })

const clickBooleanVote = () =>
    cy.contains(booleanVoteItem.name).parent().click()

// Types at once, without the limit of the field. React only sees a value set
// through the prototype.
const setCommentText = (field, text) => {
    const { HTMLTextAreaElement, Event } = field.ownerDocument.defaultView
    field.removeAttribute('maxlength')
    Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value'
    ).set.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('Single talk', function () {
    const feedback = new FeedbackApp()
    beforeEach(() => {
        waitForSettledVotes()
        feedback.open(talkUrl)
    })

    it('Check that detail & vote item are displayed correctly', function () {
        feedback.assertSpeakerInList(
            'Pierre',
            'https://randomuser.me/api/portraits/men/32.jpg'
        )
        feedback.assertInTalk('Un talk super bien', [
            'Trop de code',
            'Super intéressant',
            'Une petite pépite',
        ])
        feedback.assertVoteItem(0, 'Comment', VOTE_ITEM_TYPES.text)

        cy.get('h2')
            .parent()
            .should('contain', 'Friday, June 28')
            .should('contain', '9:00')
            .should('contain', '9:50')
        cy.checkAccessibility()
    })

    it('Check that boolean vote does work (increment/decrement count)', function () {
        feedback.clearUserSession()

        readBooleanVoteCount().then((originalVoteCount) => {
            cy.checkAccessibility()
            clickBooleanVote()
            cy.voteCount(booleanVoteItem.name).should(
                'equal',
                originalVoteCount + 1
            )

            // Saved and aggregated: a vote not saved yet can't be removed
            waitForAggregatedVotes('the vote', (votes) =>
                isBooleanVoteCount(votes, originalVoteCount + 1)
            )
            cy.voteCount(booleanVoteItem.name).should(
                'equal',
                originalVoteCount + 1
            )

            clickBooleanVote()
            cy.voteCount(booleanVoteItem.name).should(
                'equal',
                originalVoteCount
            )
            cy.checkAccessibility()
            waitForAggregatedVotes('the vote removal', (votes) =>
                isBooleanVoteCount(votes, originalVoteCount)
            )
        })
    })

    it('Check that boolean vote does work with multiples votes as the same time as text votes', function () {
        feedback.clearUserSession()

        readBooleanVoteCount().then((originalVoteCount) => {
            cy.checkAccessibility()
            clickBooleanVote()

            const inputText = stringGenerator()
            cy.get(voteTextAreaSelector).type(inputText)
            cy.contains('Save').click()
            cy.get('.comments').should('contain', inputText)
            cy.voteCount(booleanVoteItem.name).should(
                'equal',
                originalVoteCount + 1
            )

            // The page loaded again shows the aggregated votes only
            waitForAggregatedVotes(
                'the boolean and the text votes',
                (votes) =>
                    isBooleanVoteCount(votes, originalVoteCount + 1) &&
                    findTextVote(votes, textVoteItemId, inputText)?.plus === 1
            )

            // Another user
            feedback.clearUserSession()
            cy.get('.comments').should('contain', inputText)
            cy.voteCount(booleanVoteItem.name).should(
                'equal',
                originalVoteCount + 1
            )

            // new boolean vote
            clickBooleanVote()
            cy.voteCount(booleanVoteItem.name).should(
                'equal',
                originalVoteCount + 2
            )
            // new text up vote
            cy.contains('.comments li', inputText)
                .contains('button', '1 vote')
                .click()
            cy.contains('.comments li', inputText).contains('button', '2 votes')

            waitForAggregatedVotes(
                'the boolean vote and the up vote',
                (votes) =>
                    isBooleanVoteCount(votes, originalVoteCount + 2) &&
                    findTextVote(votes, textVoteItemId, inputText)?.plus === 2
            )
        })
    })

    it('Check that text vote does work (post, edit and delete)', function () {
        feedback.clearUserSession()
        cy.checkAccessibility()

        const inputText = stringGenerator()
        const textEdited = stringGenerator()

        cy.get(voteTextAreaSelector)
            .should('have.attr', 'maxlength', String(COMMENT_MAX_LENGTH))
            .type(inputText)
        cy.contains('Save').click()
        cy.get('.comments').should('contain', inputText)
        // Saved: the edit updates the saved vote
        waitForAggregatedVotes('the text vote', (votes) =>
            findTextVote(votes, textVoteItemId, inputText)
        )

        cy.get(voteTextAreaSelector).type(textEdited)
        cy.contains('Update').click()
        cy.get('.comments').should('contain', inputText + textEdited)
        cy.get('.comments').should('contain', '1 vote')
        waitForAggregatedVotes('the edited text vote', (votes) =>
            findTextVote(votes, textVoteItemId, inputText + textEdited)
        )

        cy.contains('Delete').click()
        cy.get('.comments').should('not.contain', inputText + textEdited)
        waitForAggregatedVotes(
            'the text vote removal',
            (votes) =>
                !findTextVote(votes, textVoteItemId, inputText + textEdited)
        )
    })

    it('Check that an edited comment keeps its creation date, or gets one after a reset of the votes', function () {
        feedback.clearUserSession()

        const texts = [stringGenerator(), stringGenerator(), stringGenerator()]
        const saveComment = (text, button) => {
            cy.get(voteTextAreaSelector).clear()
            cy.get(voteTextAreaSelector).type(text)
            cy.contains(button).click()
            return waitForAggregatedVotes(`the comment ${text}`, (votes) =>
                findTextVote(votes, textVoteItemId, text)
            ).then((votes) => findTextVoteId(votes, textVoteItemId, text))
        }

        saveComment(texts[0], 'Save').then((voteId) => {
            waitForUserVoteDate(voteId).then((createdAt) => {
                saveComment(texts[1], 'Update').should('equal', voteId)
                waitForUserVoteDate(voteId).should('equal', createdAt)

                resetComment(talkId, textVoteItemId, voteId)
                saveComment(texts[2], 'Update').should('equal', voteId)
                waitForUserVoteDate(voteId).should('not.equal', createdAt)
            })
        })

        cy.contains('Delete').click()
        waitForAggregatedVotes(
            'the text vote removal',
            (votes) => !findTextVote(votes, textVoteItemId, texts[2])
        )
    })

    it('Check that a comment refused by Firestore can be deleted, or saved again', function () {
        feedback.clearUserSession()

        // Longer than what the rules accept
        const saveRefusedComment = () => {
            const text = 'a'.repeat(COMMENT_MAX_LENGTH + 1)
            cy.get(voteTextAreaSelector).then(([field]) =>
                setCommentText(field, text)
            )
            cy.contains('Save').click()
            cy.contains('Unable to save the vote')
            cy.get('.comments').should('not.contain', text)
            cy.get(voteTextAreaSelector).should('have.value', text)
        }

        saveRefusedComment()
        cy.contains('Delete').click()
        cy.get(voteTextAreaSelector).should('have.value', '')

        cy.reload()
        feedback.waitForTalkVotes()
        saveRefusedComment()
        const inputText = stringGenerator()
        cy.get(voteTextAreaSelector).clear()
        cy.get(voteTextAreaSelector).type(inputText)
        cy.contains('Save').click()
        waitForAggregatedVotes('the text vote', (votes) =>
            findTextVote(votes, textVoteItemId, inputText)
        )

        cy.contains('Delete').click()
        cy.get(voteTextAreaSelector).should('have.value', '')
        waitForAggregatedVotes(
            'the text vote removal',
            (votes) => !findTextVote(votes, textVoteItemId, inputText)
        )
    })

    it('Check that a refused comment deletion keeps the text typed since', function () {
        feedback.clearUserSession()

        const inputText = stringGenerator()
        const newText = stringGenerator()
        cy.get(voteTextAreaSelector).type(inputText)
        cy.contains('Save').click()
        waitForAggregatedVotes('the text vote', (votes) =>
            findTextVote(votes, textVoteItemId, inputText)
        ).then((votes) =>
            // The rules refuse the deletion, which leaves the wrong event
            saveUserVote(findTextVoteId(votes, textVoteItemId, inputText), {
                projectId: { stringValue: 'another-event' },
            })
        )

        cy.get(voteTextAreaSelector).then(async ([field]) => {
            Cypress.$('button:contains("Delete")')[0].click()
            // React renders, Firestore did not answer yet
            await new Promise((resolve) => setTimeout(resolve))
            expect(field.value).to.equal('')
            setCommentText(field, newText)
        })
        cy.contains('Unable to save the vote')
        cy.contains('.comments li', inputText).should('contain', '1 vote')
        cy.get(voteTextAreaSelector).should('have.value', newText)

        // It edits the comment, and names the right event again
        cy.contains('Update').click()
        waitForAggregatedVotes(
            'the edited text vote',
            (votes) =>
                findTextVote(votes, textVoteItemId, newText) &&
                !findTextVote(votes, textVoteItemId, inputText)
        )
        cy.get('.comments').should('not.contain', inputText)

        cy.contains('Delete').click()
        cy.get(voteTextAreaSelector).should('have.value', '')
        waitForAggregatedVotes(
            'the text vote removal',
            (votes) => !findTextVote(votes, textVoteItemId, newText)
        )
        cy.get('.comments').should('not.contain', newText)
    })
})

describe('Single talk with votes hidden until the user vote', function () {
    const feedback = new FeedbackApp()
    const voteButtonSelector = `div[aria-label="${booleanVoteItem.name}"]`

    const setHideVotesUntilUserVote = (hideVotesUntilUserVote) =>
        updateTestProject({
            hideVotesUntilUserVote: { booleanValue: hideVotesUntilUserVote },
        })

    before(() => {
        setHideVotesUntilUserVote(true)
    })

    after(() => {
        setHideVotesUntilUserVote(false)
    })

    it('Votes cast during the visit keep the results hidden until the talk is loaded again', function () {
        waitForSettledVotes()
        feedback.open(talkUrl, { clearUserSession: true })

        getAggregatedTalkVotes(talkId).then((votesBefore) => {
            const originalVoteCount = booleanVoteCount(
                votesBefore,
                booleanVoteItem.id
            )
            const inputText = stringGenerator()
            clickBooleanVote()
            cy.get(voteTextAreaSelector).type(inputText)
            cy.contains('Save').click()
            cy.contains('Update')

            // The results exist, the page keeps them hidden
            waitForAggregatedVotes(
                'the boolean and the text votes',
                (votes) =>
                    isBooleanVoteCount(votes, originalVoteCount + 1) &&
                    findTextVote(votes, textVoteItemId, inputText)
            )
            cy.get(voteButtonSelector).should('not.contain', ' vote')
            cy.get('.comments').should('not.exist')

            cy.reload()
            feedback.waitForTalkVotes()
            cy.get(voteButtonSelector).should('contain', ' vote')
            cy.get('.comments').should('contain', inputText)
        })
    })
})
