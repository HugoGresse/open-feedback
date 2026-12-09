declare global {
    namespace Cypress {
        interface Chainable {
            /**
             * The vote count a boolean vote item shows, 0 when it shows
             * none. A query: an assertion chained to it retries it.
             */
            voteCount(voteItemName: string): Chainable<number>
        }
    }
}

const VOTE_COUNT_TEXT = /^(\d+) votes?$/

Cypress.Commands.addQuery('voteCount', (voteItemName: string) => {
    const getSpans = cy.now(
        'get',
        `div[aria-label="${voteItemName}"] button span`
    ) as () => JQuery<HTMLElement>

    return () => {
        const counts = getSpans()
            .toArray()
            .map((span) => VOTE_COUNT_TEXT.exec(span.textContent?.trim() ?? ''))
            .filter((match) => match !== null)
        return counts.length > 0 ? Number(counts[0][1]) : 0
    }
})

export {}
