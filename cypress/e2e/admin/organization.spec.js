import { stringGenerator } from '../../utils/generateString'
import { AdminApp } from '../../support/AdminApp'
import { FeedbackApp } from '../../support/FeedbackApp'

describe('Test organization as owner role', function () {
    const data = {
        orgName: `organizationOwner ${stringGenerator()}`,
        projectName: stringGenerator(),
        talk1Name: 'Talk-title-1',
        voteItem: 'Suis-carotte?',
    }

    const app = new AdminApp()
    const feedback = new FeedbackApp()

    beforeEach(() => {
        cy.clearFirebaseInstallAndAuth()
        app.open()
        app.loginIfNeeded()
    })

    it('Create a new organization, change voting form, langs, theme, and verify on project', function () {
        app.organization.newOrganization(data.orgName)
        app.organization.assertNewOrgScreen(data.orgName, ['currentOne?'])
        cy.checkAccessibility()

        app.organization.openUserRoleInfo(0)
        app.organization.assertUserRoleInfo()
        cy.checkAccessibility()
        app.organization.closeUserRoleInfo()

        const newOrgName = stringGenerator()
        app.organization.openSettings(newOrgName)
        app.organization.setOrganizationName(newOrgName)
        app.organization.saveSettings()
        app.organization.assertNewOrgScreen(newOrgName, [''])

        app.organization.openVotingForm()

        app.settings.addLanguage('Deutsch')
        app.settings.setForceSoloTalkRedirect(false)

        const langLabel =
            'Deutsch (de) - You can edit the languages from the Event & Theme page'

        app.votingForm.assertVoteItemLength(9, langLabel, false)
        app.votingForm.addVoteItemWithLang(
            data.voteItem,
            data.voteItem,
            langLabel
        )
        cy.checkAccessibility()

        cy.wait(3000) // multiple saved snackbar messages
        app.votingForm.save(false, true)

        app.organization.openTheme()
        app.eventTheme.addChipColors()
        cy.checkAccessibility()
        const imageUrl =
            'https://openfeedback.io/static/logos/openfeedback%20black%20orange-1x.png'
        app.eventTheme.setFavicon(imageUrl)
        app.eventTheme.setLogo(imageUrl)
        app.eventTheme.save()

        app.organization.openIntegration()
        cy.contains('button', 'Generate').click()
        cy.contains('button', 'Rotate').click()
        cy.contains('[role=dialog]', 'Rotate API key?').should('be.visible')
        cy.checkAccessibility()
        cy.contains('button', 'Cancel').click()
        cy.contains('Rotate API key?').should('not.exist')
        cy.checkAccessibility()
        app.organization.close()

        // New event
        app.create(data.projectName, newOrgName)

        cy.contains(newOrgName)
        cy.contains(data.projectName)

        app.openTalks()
        app.addTalk(data.talk1Name, 'track1', 'tag')

        app.votingForm.open()
        app.votingForm.assertVoteItemLength(20, langLabel)

        app.openFeedback()
        feedback.assertLogo(imageUrl, data.projectName)
        feedback.assertTalkInList(data.talk1Name)

        feedback.openTalkByClick(data.talk1Name)
        feedback.assertInTalk(data.talk1Name, [data.voteItem])
    })

    it('Rename the organization inline, then delete it', function () {
        const orgName = `organizationDelete ${stringGenerator()}`
        const renamedOrgName = `organizationRenamed ${stringGenerator()}`

        app.organization.newOrganization(orgName)
        app.organization.assertNewOrgScreen(orgName, ['currentOne?'])

        app.organization.cancelInlineRename('not saved')
        app.organization.getWindow().find('h2').should('contain', orgName)

        app.organization.renameInline(renamedOrgName)
        app.organization
            .getWindow()
            .find('h2')
            .should('contain', renamedOrgName)
        cy.contains('Organization saved')

        // Closed, the window gives the focus back to the link that opened it
        app.organization.close()
        app.organization.getWindow().should('not.exist')
        const editLink = `a[aria-label="Edit organization ${renamedOrgName}"]`
        cy.get(editLink).focus().click()
        app.organization.assertNewOrgScreen(renamedOrgName, ['currentOne?'])
        app.organization.close()
        app.organization.getWindow().should('not.exist')
        cy.get(editLink).should('have.focus').click()

        // The window takes a lost focus: it goes on to a control
        app.organization.getWindow().contains('button', 'Add a user').click()
        cy.get('input[id=email]').type('invited@example.com')
        cy.contains('button[type=submit]', 'Add user').click()
        cy.get('button[aria-label^="Cancel the invitation"]').focus().click()
        app.organization
            .getWindow()
            .contains('button', 'Add a user')
            .should('have.focus')
        app.organization.openIntegration()
        cy.contains('button', 'Generate').focus().click()
        app.organization
            .getWindow()
            .find('input[readonly]')
            .should('have.focus')

        app.organization.openSettings()
        cy.contains('Danger zone').should('be.visible')
        cy.checkAccessibility()
        app.organization.deleteOrganization(renamedOrgName)

        cy.contains('Organization deleted!')
        cy.location('pathname').should('not.contain', '/org/')
        cy.contains(renamedOrgName).should('not.exist')
    })
})
