import { AdminApp } from '../../support/AdminApp'
import {
    deleteOrganization,
    findTextVote,
    getUserVoteStatus,
    saveOrganization,
    saveUserVote,
    updateTestProject,
    waitForAggregatedTalkVotes,
} from '../../support/firestoreEmulator'
import { onBeforeLoadChangeNavigatorLanguages } from '../../utils/onBeforeLoadChangeNavigatorLanguages'
import { stringGenerator } from '../../utils/generateString'

// The fake login user, talk and text vote item in
// cypress/fixtures/firebase-emulators-data
const userId = 'g9pdqJF6lXfuJDX6lF4CkQeESbp7'
const talkId = 'Hv0z6Vqnlk3FsJcx04Hc'
const textVoteItemId = 'QsaKifIocXRP2IdAzMOW'

const organizationId = 'moderatedOrganization'

// The event of someone else, in an organization the user belongs to
const setEventMembers = (owner: string, organization?: string) =>
    updateTestProject({
        owner: { stringValue: owner },
        members: { arrayValue: { values: [{ stringValue: owner }] } },
        organizationId: organization
            ? { stringValue: organization }
            : undefined,
    })

describe('Moderation by the organization of the event', () => {
    const app = new AdminApp()
    let voteId: string
    let comment: string

    const waitForResults = (description: string, isShown: boolean) =>
        waitForAggregatedTalkVotes(
            talkId,
            description,
            (votes) =>
                !!findTextVote(votes, textVoteItemId, comment) === isShown
        )

    const openModeration = () => {
        cy.clearFirebaseInstallAndAuth()
        app.open()
        app.loginIfNeeded()
        cy.contains('Create a new event')
        cy.visit(
            `/admin/event/${Cypress.expose('firestoreTestProjectId')}/moderation/`,
            { ...onBeforeLoadChangeNavigatorLanguages }
        )
        cy.contains('main li li', comment)
    }

    beforeEach(() => {
        comment = `moderated ${stringGenerator()}`
        voteId = `moderationRole${Date.now()}`
        const now = { timestampValue: new Date().toISOString() }
        // Hidden: it is listed from the votes, not from their results
        saveUserVote(voteId, {
            id: { stringValue: voteId },
            projectId: {
                stringValue: Cypress.expose('firestoreTestProjectId'),
            },
            talkId: { stringValue: talkId },
            voteItemId: { stringValue: textVoteItemId },
            userId: { stringValue: 'moderatedVoter' },
            status: { stringValue: 'hidden' },
            text: { stringValue: comment },
            createdAt: now,
            updatedAt: now,
        })
        setEventMembers('someoneElse', organizationId)
    })

    afterEach(() => {
        setEventMembers(userId)
        saveUserVote(voteId, { status: { stringValue: 'deleted' } })
        deleteOrganization(organizationId)
        waitForResults('the comment removal', false)
    })

    it('lets an editor of the organization show a comment', () => {
        saveOrganization(organizationId, {
            editors: [userId],
            viewers: [userId],
        })
        openModeration()
        cy.contains('button', 'Hidden votes').click()
        cy.contains('main li li', comment)
            .contains('button', 'Unhide the vote')
            .click()
        cy.contains('[role=dialog] button', 'Unhide the vote').click()
        cy.get('[role=dialog]').should('not.exist')
        getUserVoteStatus(voteId).should('equal', 'active')
        waitForResults('the comment shown', true)
        cy.contains('You can read the comments').should('not.exist')
    })

    it('only lets a viewer of the organization read the comments', () => {
        saveOrganization(organizationId, { editors: [], viewers: [userId] })
        openModeration()
        cy.contains('You can read the comments')
        cy.contains('button', 'Hidden votes').click()
        cy.contains('main li li', comment).find('button').should('not.exist')
    })
})
