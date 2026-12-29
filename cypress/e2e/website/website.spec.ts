// The website and the app as Firebase Hosting serves them together: on the
// Hosting emulator, from dist/. Run `npm run build` first.
const HOSTING = 'http://127.0.0.1:5005'

const PAGES = [
    '/',
    '/fr/',
    '/contact/',
    '/fr/contact/',
    '/legal/accessibility/',
    '/fr/legal/accessibility/',
    '/help/',
    '/fr/help/',
    '/help/api/',
    '/help/voting-form/',
    '/fr/help/json-format/',
]

const request = (path: string) =>
    cy.request({
        url: `${HOSTING}${path}`,
        followRedirect: false,
        failOnStatusCode: false,
    })

const isApp = (body: string) => body.includes('<div id="root">')

describe('Website', () => {
    PAGES.forEach((path) => {
        it(`shows ${path}, accessible on a desktop and on a phone`, () => {
            cy.visit(`${HOSTING}${path}`)
            cy.get('h1').should('be.visible')
            cy.checkAccessibility()

            cy.viewport(375, 812)
            cy.checkAccessibility()
            cy.document().should(({ documentElement }) => {
                expect(documentElement.scrollWidth, 'width').to.be.at.most(
                    documentElement.clientWidth
                )
            })
        })
    })

    it('stays accessible in the dark theme of the documentation', () => {
        cy.visit(`${HOSTING}/help/api/`, {
            onBeforeLoad: (win) =>
                win.localStorage.setItem('starlight-theme', 'dark'),
        })
        cy.get('html').should('have.attr', 'data-theme', 'dark')
        cy.checkAccessibility()
    })

    it('serves llms.txt, robots.txt and the sitemap as files', () => {
        request('/llms.txt').then(({ status, headers, body }) => {
            expect(status).to.equal(200)
            expect(headers['content-type']).to.contain('text/plain')
            expect(body).to.contain('# OpenFeedback')
        })
        request('/robots.txt').its('body').should('contain', 'Sitemap:')
        request('/sitemap-index.xml').its('body').should('contain', '<sitemap>')
    })

    it('adds the slash at the end of its paths', () => {
        ;['/help', '/fr', '/contact', '/help/api'].forEach((path) => {
            request(path).then(({ status, headers }) => {
                expect(status).to.equal(301)
                expect(headers.location).to.equal(`${path}/`)
            })
        })
    })

    it('leaves the other paths to the app', () => {
        ;[
            '/an-event',
            '/an-event/2027-06-24/a-talk?hideHeader=true',
            '/helper',
            '/contacts/0/a-talk',
            '/frontend-day',
            '/france/2027-06-24',
            '/pagefind',
            '/assets',
            '/admin',
            '/admin/event/anId/dashboard',
            '/superadmin/',
        ].forEach((path) => {
            request(path).then(({ status, body, headers }) => {
                expect(status, path).to.equal(200)
                expect(isApp(body), `${path} is the app`).to.equal(true)
                expect(headers['cache-control'], path).to.equal('no-cache')
            })
        })
    })

    it('does not start the app for a page it does not have', () => {
        ;[
            '/help/nothing',
            '/legal',
            '/legal/',
            '/fr/nothing/',
            '/contact/a',
        ].forEach((path) => {
            request(path).then(({ status, body }) => {
                expect(status, path).to.equal(404)
                expect(isApp(body), `${path} is the app`).to.equal(false)
                expect(body).to.contain('404')
            })
        })
    })

    it('sends a message, and says when it fails', () => {
        // Google's script, only once somebody uses the form
        cy.intercept('https://www.google.com/recaptcha/api.js*', {
            headers: { 'content-type': 'text/javascript' },
            body: `window.grecaptcha = {
                ready: (callback) => callback(),
                execute: () => Promise.resolve('a-token'),
            }`,
        }).as('recaptcha')
        cy.intercept('POST', '**/sendContactEmail', {
            body: { success: false, error: 'Captcha not valid' },
        }).as('refused')

        cy.visit(`${HOSTING}/contact/`)
        cy.get('form').should('be.visible')
        cy.get('@recaptcha.all').should('have.length', 0)
        cy.checkAccessibility()

        cy.get('#email').type('visitor@example.com')
        cy.get('#message').type('Hello')
        cy.get('form button').click()
        cy.wait('@refused')
        cy.get('[role=status]').should('contain', 'The message was not sent')
        cy.get('#message').should('have.value', 'Hello')

        cy.intercept('POST', '**/sendContactEmail', {
            body: { success: true },
        }).as('sent')
        cy.get('form button').click()
        cy.wait('@sent')
            .its('request.body')
            .then((body) => JSON.parse(body))
            .should('deep.equal', {
                email: 'visitor@example.com',
                message: 'Hello',
                recaptchaV3Response: 'a-token',
            })
        cy.get('[role=status]').should('contain', 'Message sent')
        cy.get('#message').should('have.value', '')
        cy.checkAccessibility()
    })
})
