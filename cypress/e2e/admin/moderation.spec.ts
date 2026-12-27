import { AdminApp } from '../../support/AdminApp'
import {
    findTextVote,
    getUserVoteStatus,
    saveUserVote,
    waitForAggregatedTalkVotes,
} from '../../support/firestoreEmulator'
import { onBeforeLoadChangeNavigatorLanguages } from '../../utils/onBeforeLoadChangeNavigatorLanguages'
import { stringGenerator } from '../../utils/generateString'

// The talk and its text vote item in cypress/fixtures/firebase-emulators-data
const talkId = 'Hv0z6Vqnlk3FsJcx04Hc'
const textVoteItemId = 'QsaKifIocXRP2IdAzMOW'
const deletedMessage = 'The author deleted this comment'
const editedMessage = 'The author edited this comment'

describe('Moderation of the comments', () => {
    const app = new AdminApp()
    let voteId: string
    let comment: string

    const saveAsAuthor = (fields: Parameters<typeof saveUserVote>[1]) =>
        saveUserVote(voteId, {
            ...fields,
            updatedAt: { timestampValue: new Date().toISOString() },
        })
    const setStatus = (status: 'active' | 'deleted') =>
        saveAsAuthor({ status: { stringValue: status } })
    const waitForResults = (
        description: string,
        isShown: boolean,
        text = comment
    ) =>
        waitForAggregatedTalkVotes(
            talkId,
            description,
            (votes) => !!findTextVote(votes, textVoteItemId, text) === isShown
        )

    const clickInComment = (button: RegExp, text = comment) =>
        cy.contains('main li li', text).contains('button', button).click()
    const confirm = (button: string) => {
        cy.contains('[role=dialog] button', button).click()
        cy.get('[role=dialog]').should('not.exist')
    }
    const hide = () => {
        clickInComment(/^hide$/)
        confirm('Hide vote')
    }
    const unhide = () => {
        clickInComment(/^Unhide the vote$/)
        confirm('Unhide the vote')
    }
    const openHiddenVotes = () => cy.contains('button', 'Hidden votes').click()

    beforeEach(() => {
        comment = `moderated ${stringGenerator()}`
        voteId = `moderation${Date.now()}`
        const now = { timestampValue: new Date().toISOString() }
        saveUserVote(voteId, {
            id: { stringValue: voteId },
            projectId: {
                stringValue: Cypress.expose('firestoreTestProjectId'),
            },
            talkId: { stringValue: talkId },
            voteItemId: { stringValue: textVoteItemId },
            userId: { stringValue: 'moderatedVoter' },
            status: { stringValue: 'active' },
            text: { stringValue: comment },
            createdAt: now,
            updatedAt: now,
        })
        waitForResults('the comment', true)

        cy.clearFirebaseInstallAndAuth()
        app.open()
        app.loginIfNeeded()
        cy.contains('Create a new event')
        cy.visit(
            `/admin/event/${Cypress.expose('firestoreTestProjectId')}/moderation/`,
            { ...onBeforeLoadChangeNavigatorLanguages }
        )
        cy.contains('main li li', comment)
    })

    afterEach(() => {
        setStatus('deleted')
        waitForResults('the comment removal', false)
    })

    it('hides a comment, then shows it again', () => {
        hide()
        waitForResults('the comment hidden', false)
        openHiddenVotes()
        unhide()
        waitForResults('the comment shown again', true)
        cy.contains(deletedMessage).should('not.exist')
    })

    it('does not hide a comment its author deleted since', () => {
        setStatus('deleted')
        waitForResults('the comment deleted', false)

        hide()
        cy.contains(deletedMessage)
        cy.contains('main li li', comment).should('not.exist')
        getUserVoteStatus(voteId).should('equal', 'deleted')
    })

    it('does not bring back a hidden comment its author deleted since', () => {
        hide()
        waitForResults('the comment hidden', false)
        setStatus('deleted')

        openHiddenVotes()
        unhide()
        cy.contains(deletedMessage)
        cy.contains('main li li', comment).should('not.exist')
        getUserVoteStatus(voteId).should('equal', 'deleted')
    })

    it('shows a comment edited while hidden only once its new text is read', () => {
        hide()
        waitForResults('the comment hidden', false)
        const listedText = comment
        comment = `edited ${stringGenerator()}`
        saveAsAuthor({ text: { stringValue: comment } })

        openHiddenVotes()
        clickInComment(/^Unhide the vote$/, listedText)
        confirm('Unhide the vote')
        cy.contains(editedMessage)
        getUserVoteStatus(voteId).should('equal', 'hidden')

        unhide()
        waitForResults('the edited comment shown', true)
    })
})
