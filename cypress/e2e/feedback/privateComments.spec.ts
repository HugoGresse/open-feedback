import { FeedbackApp } from '../../support/FeedbackApp'
import {
    findTextVote,
    getAggregatedTalkVotes,
    getPublicReadStatus,
    updateTestProject,
    waitForAggregatedTalkVotes,
    waitForSettledTalkVotes,
} from '../../support/firestoreEmulator'
import { stringGenerator } from '../../utils/generateString'

// The talk and its vote items in cypress/fixtures/firebase-emulators-data
const talkId = 'Hv0z6Vqnlk3FsJcx04Hc'
const talkUrl = `2019-06-28/${talkId}`
const booleanVoteItemId = 'aByfj0wwqWwIA6QN0hHO'
const textVoteItemId = 'QsaKifIocXRP2IdAzMOW'
const voteTextAreaSelector = 'textarea[placeholder="Your answer"]'
const notice = 'Only the event organizers will read your comment.'

const setPrivateComments = (privateComments: boolean) =>
    updateTestProject({ privateComments: { booleanValue: privateComments } })

describe('Private comments', () => {
    const feedback = new FeedbackApp()

    after(() => {
        setPrivateComments(false)
        waitForSettledTalkVotes(talkId, [booleanVoteItemId], [textVoteItemId])
    })

    it('hides the comments posted before and after the switch, and brings them back', () => {
        const publicComment = `public ${stringGenerator()}`
        const privateComment = `private ${stringGenerator()}`

        setPrivateComments(false)
        waitForSettledTalkVotes(talkId, [booleanVoteItemId], [textVoteItemId])
        feedback.open(talkUrl, { clearUserSession: true })
        cy.contains(notice).should('not.exist')
        cy.get(voteTextAreaSelector).type(publicComment)
        cy.contains('Save').click()
        cy.get('.comments').should('contain', publicComment)
        waitForAggregatedTalkVotes(talkId, 'the public comment', (votes) =>
            findTextVote(votes, textVoteItemId, publicComment)
        )

        setPrivateComments(true)
        waitForAggregatedTalkVotes(
            talkId,
            'no public comments',
            (votes) => votes[textVoteItemId] === undefined
        )

        // Another user
        feedback.clearUserSession()
        cy.contains(notice)
        cy.get('.comments li').should('not.exist')
        cy.get(voteTextAreaSelector).type(privateComment)
        cy.contains('Save').click()
        waitForAggregatedTalkVotes(
            talkId,
            'both comments, private',
            (votes) =>
                findTextVote(votes, textVoteItemId, publicComment)?.plus ===
                    1 && findTextVote(votes, textVoteItemId, privateComment),
            'privateSessionVotes'
        )
        getAggregatedTalkVotes(talkId).then((votes) => {
            expect(votes[textVoteItemId]).to.equal(undefined)
        })
        getPublicReadStatus(`/privateSessionVotes/${talkId}`).should(
            'equal',
            403
        )
        getPublicReadStatus(`/sessionVotes/${talkId}`).should('equal', 200)
        cy.checkA11yWithoutFirebaseEmulatorsWarningAndH1()

        // Its author still edits it, then deletes it
        cy.reload()
        feedback.waitForTalkVotes()
        cy.get(voteTextAreaSelector).should('have.value', privateComment)
        cy.get('.comments li').should('not.exist')
        cy.get(voteTextAreaSelector).type(' edited')
        cy.contains('Update').click()
        waitForAggregatedTalkVotes(
            talkId,
            'the edited comment',
            (votes) =>
                findTextVote(votes, textVoteItemId, `${privateComment} edited`),
            'privateSessionVotes'
        )
        cy.contains('Delete').click()
        cy.get(voteTextAreaSelector).should('have.value', '')
        waitForAggregatedTalkVotes(
            talkId,
            'the comment removal',
            (votes) =>
                !findTextVote(
                    votes,
                    textVoteItemId,
                    `${privateComment} edited`
                ),
            'privateSessionVotes'
        )

        setPrivateComments(false)
        waitForAggregatedTalkVotes(
            talkId,
            'the comments public again',
            (votes) =>
                findTextVote(votes, textVoteItemId, publicComment)?.plus === 1
        )
        cy.reload()
        feedback.waitForTalkVotes()
        cy.contains(notice).should('not.exist')
        cy.get('.comments').should('contain', publicComment)
        cy.get('.comments').should('not.contain', privateComment)
    })
})
