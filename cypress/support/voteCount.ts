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
    const selector = `div[aria-label="${voteItemName}"] button`
    const getButton = cy.now('get', selector) as () => JQuery<HTMLElement>

    return () => {
        const $button = getButton()
        if ($button.length === 0) {
            // Thrown errors are retried until the query times out: without
            // the button, the count is unknown, not 0
            throw new Error(`Expected to find the vote item: ${selector}`)
        }
        const counts = $button
            .find('span')
            .toArray()
            .map((span) => VOTE_COUNT_TEXT.exec(span.textContent?.trim() ?? ''))
            .filter((match) => match !== null)
        return counts.length > 0 ? Number(counts[0][1]) : 0
    }
})

export {}
