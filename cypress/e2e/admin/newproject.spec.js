import { stringGenerator } from '../../utils/generateString'
import { AdminApp } from '../../support/AdminApp'
import { FeedbackApp } from '../../support/FeedbackApp'

describe('Test creating a new project', function () {
    const data = {
        projectName: stringGenerator(),
        talk1Name: 'Ttit1',
        talk2Name: 'Ttit2',
        speaker1: {
            name: 'hugo',
            photoUrl: 'https://api.adorable.io/avatars/100/1.png',
        },
        speaker2: {
            name: 'marceau',
            photoUrl: 'https://api.adorable.io/avatars/100/2.png',
        },
        speaker3: {
            name: 'clément',
            photoUrl: 'https://api.adorable.io/avatars/100/3.png',
        },
        track1: 'Amphi',
        track2: 'Salle',
        track3: 'Outside',
        tag1: 'Front',
        tag2: 'Back',
        tag3: 'Infra',
        tag4: 'Design',
        voteItem1: 'ANewVoteItem',
    }

    const app = new AdminApp()
    const feedback = new FeedbackApp()

    beforeEach(() => {
        cy.clearFirebaseInstallAndAuth()
        app.open()
        app.loginIfNeeded()
    })

    it('New OpenFeedback project', function () {
        cy.contains('Create a new event') // prevent axe to fail on unloaded document
        cy.checkA11yWithoutFirebaseEmulatorsWarning()

        // -- The talks of the event opened before must not show in the new one
        cy.contains('Local test project').click()
        app.openTalks()
        app.assertTalk('Random talk about React')
        app.backToEventList()

        app.create(data.projectName, null, true)
        cy.contains(data.projectName)

        // -- A new event opens on its talks, empty at first
        cy.location('pathname').should('match', /\/admin\/event\/.+\/talks\/$/)
        cy.contains('main h3', 'No talks yet')

        cy.contains('a', 'Speakers').click()
        cy.contains('main h3', 'No speakers yet')
        app.openPanelFromBlankState('Add speaker', 'Add a new speaker')

        cy.contains('a', 'Moderation').click()
        cy.contains('main h3', 'No comments to moderate')
        cy.contains('main a', 'Go to talks').click()

        app.openPanelFromBlankState('Add talks', 'Add a new talk')
        app.addTalk(data.talk1Name, data.track1, data.tag1)
        cy.contains('No talks yet').should('not.exist')

        cy.get('main input[placeholder=Search]').type('nothing like it')
        cy.contains('main h3', 'Nothing matches')
        cy.contains('No talks yet').should('not.exist')
        cy.get('button[aria-label="Remove current search"]').click()

        // -- Edit the added talk to add 2 speakers
        app.editTalk(data.talk1Name, [data.speaker1, data.speaker2])
        cy.wait(500)
        app.assertTalk(data.talk1Name, [data.speaker1.name, data.speaker2.name])

        // -- Add a new talk with existing stuff
        app.addTalk(
            data.talk2Name,
            null,
            null,
            {
                addFirstAvailableTrack: true,
                assertTrackTitle: data.track1,
            },
            {
                addTagFromAutoComplete: data.tag1,
            },
            [
                {
                    typeForAutoComplete: data.speaker2.name,
                    useFirstFromAutoComplete: true,
                },
            ]
        )

        app.assertTalk(data.talk2Name)
        cy.get(`span:contains(${data.speaker2.name})`).should('have.length', 2)

        app.votingForm.open()
        app.votingForm.assertVoteItemLength(9, 0)
        app.votingForm.addVoteItem(data.voteItem1)
        app.votingForm.save()
        app.votingForm.assertVoteItemLength(10, 0)

        app.openFeedback()
        feedback.assertTalkInList(data.talk1Name)
        feedback.assertTalkInList(data.talk2Name)
        feedback.assertSpeakerInList(data.speaker1.name)
        feedback.assertSpeakerInList(data.speaker2.name)

        feedback.openTalkByClick(data.talk1Name)
        feedback.assertInTalk(data.talk1Name, [data.voteItem1])
    })
})
