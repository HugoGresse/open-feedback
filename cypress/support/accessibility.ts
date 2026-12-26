import type { ContextObject, Result } from 'axe-core'

declare global {
    namespace Cypress {
        interface Chainable {
            /** Injects axe if needed, waits for a settled page, checks it. */
            checkAccessibility(): Chainable<void>
        }
    }
}

const CONTEXT: ContextObject = {
    // Added by the Firebase emulators at the bottom of the screen: "Running in
    // emulator mode. Do not use with production credentials."
    exclude: [['.firebase-emulator-warning']],
}

const isRunning = (animation: Animation) =>
    animation.playState === 'running' &&
    animation.effect?.getComputedTiming().iterations !== Infinity

/**
 * A loader has nothing to check, and the colors of an element fading in or out
 * are not the ones people read.
 */
const waitForSettledPage = () => {
    cy.get('[role=progressbar]:visible').should('not.exist')
    cy.document().should((doc) => {
        expect(
            doc.getAnimations().filter(isRunning),
            'running animations'
        ).to.have.length(0)
    })
}

/** The error of cypress-axe only gives the number of violations. */
const failWithDetails = (violations: Result[]) => {
    throw new Error(
        violations
            .map(
                ({ id, help, nodes }) =>
                    `Accessibility, ${id}: ${help}\n${nodes
                        .map(({ html }) => `  ${html}`)
                        .join('\n')}`
            )
            .join('\n')
    )
}

Cypress.Commands.add('checkAccessibility', () => {
    waitForSettledPage()

    // Gone after each page load
    cy.window({ log: false }).then((win) => {
        if (!('axe' in win)) {
            cy.injectAxe()
        }
    })
    cy.configureAxe({
        checks: [
            {
                id: 'region',
                options: {
                    // The default value, then the menus and the lists of
                    // options: Material UI renders them at the end of the body,
                    // out of the landmarks. As for dialogs, the focus is moved
                    // or linked to them. Every other rule still checks them.
                    regionMatcher:
                        'dialog, [role=dialog], [role=alertdialog], svg, .MuiMenu-root, .MuiAutocomplete-popper',
                },
            },
        ],
    })
    cy.checkA11y(CONTEXT, undefined, failWithDetails)
})
