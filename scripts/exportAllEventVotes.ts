import './helpers/initFirestore'
import { db } from './helpers/updates'
import fs from 'fs'

/** The votes of each choice, like `Bad: 1, OK: 4, Good: 7, N/A: 2` */
const getScaleVotesAsString = (
    scale: { labels: string[]; notApplicable?: boolean },
    votes: { [choice: string]: number }
) =>
    [
        ...scale.labels.map((label, index) => [label, votes[index + 1]]),
        ...(scale.notApplicable ? [['N/A', votes.na]] : []),
    ]
        .map(([label, count]) => `${label}: ${count ?? 0}`)
        .join(', ')

const exportAllEventVotes = async (projectId: string) => {
    const project = (await db
        .collection('projects')
        .doc(projectId)
        .get()
        .then((doc) => doc.data())) as any

    console.log('==> Getting session data')
    const dataResponse = await fetch(project.config.jsonUrl).then((res) =>
        res.json()
    )

    const sessions: any[] = Object.keys(dataResponse.sessions).map(
        (key: string) => ({
            id: key,
            ...dataResponse.sessions[key],
        })
    )
    console.log(`Found ${sessions.length} sessions`)

    const sessionsWithSpeakersName = sessions.map((session: any) => {
        return {
            ...session,
            speakersName: session.speakers
                .map(
                    (speakerId: string) => dataResponse.speakers[speakerId].name
                )
                .join(', '),
        }
    })

    const finalExport = []

    for (const session of sessionsWithSpeakersName) {
        console.log(`Exporting session ${session.id}`)
        const event = db.collection('projects').doc(projectId)
        // The comments of an event with privateComments are in the second one
        const votes = await db.getAll(
            event.collection('sessionVotes').doc(session.id),
            event.collection('privateSessionVotes').doc(session.id)
        )
        const sessionVotes: any = Object.assign(
            {},
            ...votes.map((doc) => doc.data())
        )

        finalExport.push({
            sessionId: session.id,
            title: session.title,
            speakers: session.speakers.join(', '),
            speakersName: session.speakersName,
            tags: (session.tags || []).join(', '),
            trackTitle: session.trackTitle,
            ...Object.keys(sessionVotes || {}).reduce<{
                [key: string]: string
            }>((acc, key) => {
                const voteResult = sessionVotes[key]
                const voteItem = project.voteItems.find(
                    (item: { id: string }) => item.id === key
                )
                const voteResultAsString = voteItem?.scale
                    ? getScaleVotesAsString(voteItem.scale, voteResult)
                    : typeof voteResult === 'object'
                        ? Object.values(voteResult)
                              .filter((v: any) => !!v.text)
                              .map((v: any) => v.text + ' (' + v.plus + ')')
                              .join(', ')
                              .replaceAll('\n', ' ')
                        : voteResult

                const voteQuestion = voteItem?.name

                if (voteQuestion) {
                    acc[voteQuestion] = voteResultAsString
                }
                return acc
            }, {}),
        })
    }

    console.log(`==> Done exporting ${finalExport.length} sessions votes`)

    // Write the final export to a CSV file
    const csv = require('csv-writer').createObjectCsvWriter({
        path: './exported-event-votes.csv',
        header: [
            {
                id: 'sessionId',
                title: 'sessionId',
            },
            {
                id: 'title',
                title: 'title',
            },
            {
                id: 'speakers',
                title: 'speakers',
            },
            {
                id: 'speakersName',
                title: 'speakersName',
            },
            {
                id: 'tags',
                title: 'tags',
            },
            {
                id: 'trackTitle',
                title: 'trackTitle',
            },
            ...project.voteItems.map((item: { id: string; name: string }) => ({
                id: item.name,
                title: item.name,
            })),
        ],
        fieldDelimiter: ';',
    })
    await csv.writeRecords(finalExport)

    // write the final export to a JSON file
    fs.writeFileSync(
        './exported-event-votes.json',
        JSON.stringify(finalExport, null, 2)
    )

    console.log('==> Done writing the final export to a CSV file')
}

exportAllEventVotes('devbcn24')
