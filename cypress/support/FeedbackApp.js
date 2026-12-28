import { VOTE_ITEM_TYPES } from './AdminApp'
import { onBeforeLoadChangeNavigatorLanguages } from '../utils/onBeforeLoadChangeNavigatorLanguages.js'

// /{projectId}/{date}/{talkId}
const isTalkPath = (pathname) =>
    pathname.split('/').filter(Boolean).length === 3

export class FeedbackApp {
    open(talkId, options = {}) {
        const rootUrl = `/${Cypress.expose('firestoreTestProjectId')}`
        if (talkId) {
            cy.visit(`${rootUrl}/${talkId}`, {
                ...onBeforeLoadChangeNavigatorLanguages,
            })
        } else {
            cy.visit(rootUrl, {
                ...onBeforeLoadChangeNavigatorLanguages,
            })
        }

        if (options.clearUserSession) {
            this.clearUserSession()
        }
    }

    openTalkByClick(name) {
        cy.contains(name).click()
        // On the talk page, not on the list anymore
        cy.contains('h2', name)
        cy.checkAccessibility()
    }

    // On a talk page, also waits for the new user's votes: see waitForTalkVotes
    clearUserSession() {
        // New user account without any voted stuffs. Deleted from the command
        // queue: called from a test body or a .then() callback, a direct call
        // would delete the session before the commands queued before it run.
        cy.then(() => {
            indexedDB.deleteDatabase('firebaseLocalStorageDb')
            indexedDB.deleteDatabase('firebase-installations-database')
            indexedDB.deleteDatabase('firebase-heartbeat-database')
        })
        cy.clearCookies()

        cy.reload()
        cy.location('pathname').then((pathname) => {
            if (isTalkPath(pathname)) {
                this.waitForTalkVotes()
            }
        })
    }

    // On a talk page: the user is signed in, their votes and the talk vote
    // results are loaded. A vote cast before is refused, or loses its count
    // when the results arrive.
    waitForTalkVotes() {
        // The anonymous sign-in may first wait for the auth emulator
        cy.get('[data-testid=VoteItems]', { timeout: 10000 }).should(
            'have.attr',
            'aria-busy',
            'false'
        )
        // Votes that failed to load end the loading too
        cy.contains('Unable to load the vote results').should('not.exist')
    }

    assertLogo(expectedLogoUrl, eventName) {
        cy.get(`img[alt="logo ${eventName}"]`).should(
            'have.attr',
            'src',
            expectedLogoUrl
        )
    }

    assertTitle(expectedTitle, shouldBeHidden) {
        if (shouldBeHidden) {
            // For screen readers only, even with enough room for it
            cy.viewport(1280, 1000)
            cy.get('h1')
                .should('have.text', expectedTitle)
                .invoke('outerWidth')
                .should('equal', 1)
        } else {
            cy.get('img[alt=logo]').next().contains(expectedTitle)
        }
    }

    assertScheduleLink(expectedLink) {
        cy.get('a[target=_blank]').should('have.attr', 'href', expectedLink)
    }

    assertTracks(expectedCount, names = []) {
        cy.get('h2').should('have.length', expectedCount)
        for (const name of names) {
            cy.get('h2').should('contain', name)
        }
    }

    assertTalks(expectedCount, names = []) {
        cy.get('.talk').should('have.length', expectedCount)
        for (const name of names) {
            cy.get('.talk').should('contain', name)
        }
    }

    assertTalksSearchSuggestions(expectedCount, names = []) {
        cy.get('.talk').should('have.length', expectedCount)
        for (const name of names) {
            cy.get('.talk').should('contain', name)
        }
    }

    assertTalkInList(name) {
        cy.get('#root').should('contain', name)
    }

    search(term) {
        cy.get('input[placeholder=Search]').clear().type(term)
    }

    assertFirstTalkInTrack(trackName, talkUrl, talkTitle, talkSpeaker) {
        cy.get('h2')
            .first()
            .contains(trackName)
            .next()
            .within(() => {
                cy.get('a')
                    .should('have.attr', 'href', talkUrl)
                    .should('contain', talkTitle)
                    .should('contain', talkSpeaker)
            })
    }

    // Within a singular talk

    assertSpeakerInList(name, avatarUrl = null) {
        cy.get('#root').should('contain', name)
        if (avatarUrl) {
            cy.get(`img[alt="Avatar of ${name}"]`).should(
                'have.attr',
                'src',
                avatarUrl
            )
        }
    }

    assertInTalk(talkName, voteItems = []) {
        cy.get('h2').should('contain', talkName)
        for (const voteItemName of voteItems) {
            cy.get('#root').should('contain', voteItemName)
        }
    }

    assertOutsideVoteRange() {
        cy.get('div[data-testid=VoteItem]').eq(0).click()
        const expectedString =
            'Unable to save the vote, the vote period has passed.'
        cy.get('body')
            .contains(expectedString)
            .should('have.text', expectedString)
    }

    assertVoteItem(position, name, type) {
        cy.get('div[data-testid=VoteItem]')
            .eq(position)
            .within(() => {
                switch (type) {
                    case VOTE_ITEM_TYPES.text:
                        cy.contains('h3', name)
                        break
                    case VOTE_ITEM_TYPES.chip:
                        cy.contains('span', name)
                        break
                    case VOTE_ITEM_TYPES.title:
                        cy.contains('h3', name)
                        break
                    case VOTE_ITEM_TYPES.separator:
                        cy.get('hr').should('be.visible')
                        break
                    default:
                        throw new Error(
                            `${type} not managed in Cypress assertVoteItem`
                        )
                }
            })
    }
}
