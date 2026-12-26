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
// As the event of the fixtures, and most events
const removePrivateComments = () =>
    updateTestProject({ privateComments: undefined })

const waitForPrivateComments = (
    description: string,
    isReached: Parameters<typeof waitForAggregatedTalkVotes>[2]
) => {
    waitForAggregatedTalkVotes(
        talkId,
        description,
        isReached,
        'privateSessionVotes'
    )
    getAggregatedTalkVotes(talkId).then((publicVotes) => {
        expect(publicVotes[textVoteItemId]).to.equal(undefined)
    })
}

describe('Private comments', () => {
    const feedback = new FeedbackApp()

    after(() => {
        removePrivateComments()
        waitForSettledTalkVotes(talkId, [booleanVoteItemId], [textVoteItemId])
    })

    it('hides the comments from everyone but their author, then brings them back', () => {
        const comment = stringGenerator()
        const editedComment = `${comment} edited`
        const privateComment = `private ${stringGenerator()}`

        removePrivateComments()
        waitForSettledTalkVotes(talkId, [booleanVoteItemId], [textVoteItemId])
        feedback.open(talkUrl, { clearUserSession: true })
        cy.contains(notice).should('not.exist')
        cy.get(voteTextAreaSelector).type(comment)
        cy.contains('Save').click()
        cy.get('.comments').should('contain', comment)
        waitForAggregatedTalkVotes(talkId, 'the public comment', (votes) =>
            findTextVote(votes, textVoteItemId, comment)
        )

        // The comment posted before the switch leaves the public document
        setPrivateComments(true)
        waitForPrivateComments(
            'the comment, private',
            (votes) => findTextVote(votes, textVoteItemId, comment)?.plus === 1
        )
        getPublicReadStatus(`/sessionVotes/${talkId}`).should('equal', 200)
        getPublicReadStatus(`/privateSessionVotes/${talkId}`).should(
            'equal',
            403
        )

        // Its author still reads, edits and deletes it
        cy.reload()
        cy.injectAxe()
        feedback.waitForTalkVotes()
        cy.contains(notice)
        cy.get(voteTextAreaSelector).should('have.value', comment)
        cy.get('.comments li').should('not.exist')
        cy.checkA11yWithoutFirebaseEmulatorsWarningAndH1()
        cy.get(voteTextAreaSelector).type(' edited')
        cy.contains('Update').click()
        waitForPrivateComments(
            'the edited comment',
            (votes) =>
                findTextVote(votes, textVoteItemId, editedComment)?.plus === 1
        )
        cy.contains('Delete').click()
        cy.get(voteTextAreaSelector).should('have.value', '')
        waitForPrivateComments(
            'the comment removal',
            (votes) => !findTextVote(votes, textVoteItemId, editedComment)
        )

        cy.get(voteTextAreaSelector).type(privateComment)
        cy.contains(/^(Save|Update)$/).click()
        waitForPrivateComments('the new comment', (votes) =>
            findTextVote(votes, textVoteItemId, privateComment)
        )
        cy.get('.comments li').should('not.exist')

        setPrivateComments(false)
        waitForAggregatedTalkVotes(
            talkId,
            'the comment public again',
            (votes) =>
                findTextVote(votes, textVoteItemId, privateComment)?.plus === 1
        )
        cy.reload()
        feedback.waitForTalkVotes()
        cy.contains(notice).should('not.exist')
        cy.get('.comments')
            .should('contain', privateComment)
            .and('not.contain', comment)
    })
})
