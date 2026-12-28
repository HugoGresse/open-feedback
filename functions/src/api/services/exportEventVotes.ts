import type { App as FirebaseApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { BadRequestError } from '../others/Errors'
import {
    isScaleCounts,
    type ScaleSettings,
    toScaleColumns,
} from '../../helpers/scaleVotes'
import {
    getComments,
    mergeComments,
    PRIVATE_VOTES_COLLECTION,
    PUBLIC_VOTES_COLLECTION,
} from '../../triggers/models/talkComments'

interface VoteItem {
    id: string
    name: string
    scale?: ScaleSettings
}

// The fields of a project doc this export needs. The project doc carries more,
// but only these matter for building the vote export.
export interface ExportableProject {
    id: string
    voteItems?: VoteItem[]
    config?: { jsonUrl?: string }
    privateComments?: boolean
}

export interface EventVoteRow {
    sessionId: string
    title?: string
    speakers?: string
    speakersName?: string
    tags?: string
    trackTitle?: string
    // One extra column per vote item, keyed by the vote item name. Count-type
    // votes (boolean tallies) are numbers; text votes are strings. A scale has
    // several columns, see toScaleColumns.
    [voteColumn: string]: string | number | null | undefined
}

interface OpenFeedbackData {
    sessions: Record<string, Session>
    speakers: Record<string, { name?: string }>
}

interface Session {
    title?: string
    speakers?: string[]
    tags?: string[]
    trackTitle?: string
}

// Turn a single sessionVotes value into a column value. Count-type votes are
// numeric tallies (kept as numbers); text votes are a map of { text, plus }
// entries (flattened to a string).
const voteValueToColumn = (voteResult: unknown): string | number => {
    if (typeof voteResult === 'number') {
        return voteResult
    }
    if (typeof voteResult !== 'object' || voteResult === null) {
        return String(voteResult)
    }
    return Object.values(
        voteResult as Record<string, { text?: string; plus?: number }>
    )
        .filter((v) => !!v?.text)
        .map((v) => `${v.text} (${v.plus ?? 0})`)
        .join(', ')
        .replaceAll('\n', ' ')
}

/**
 * Build the per-session vote export for an event (project), reusing the core
 * transformation of scripts/exportAllEventVotes.ts: read the event's public
 * sessions/speakers JSON, then join each session with its `sessionVotes` doc
 * and flatten votes into columns keyed by vote-item name.
 *
 * Returns plain rows (no CSV/file IO — that stays in the script).
 */
export const buildEventVotesExport = async (
    firebaseApp: FirebaseApp,
    project: ExportableProject
): Promise<EventVoteRow[]> => {
    const jsonUrl = project.config?.jsonUrl
    if (!jsonUrl) {
        throw new BadRequestError(
            'This event has no public data URL (config.jsonUrl); nothing to export.'
        )
    }

    const db = getFirestore(firebaseApp)
    const data = await fetchEventData(jsonUrl)

    const sessions = Object.keys(data.sessions || {}).map((id) => ({
        id,
        ...data.sessions[id],
    }))
    // Index vote items by id once instead of re-scanning per session.
    const voteItemsById = new Map(
        (project.voteItems || []).map((item) => [item.id, item])
    )
    // Two scales with one name would write in the same columns
    const names = (project.voteItems || []).map(({ name }) => name)
    const toScaleName = ({ id, name }: VoteItem) =>
        names.indexOf(name) === names.lastIndexOf(name)
            ? name
            : `${name} (${id})`

    const event = db.collection('projects').doc(project.id)
    // Fetch every session's votes concurrently; sequential awaits would be slow
    // and risk route timeouts on events with many sessions. Promise.all keeps
    // the original session order. The documents of a session are read together:
    // its comments may be moving from one to the other.
    const readVotes = (...collections: string[]) =>
        Promise.all(
            sessions.map(async ({ id }) => {
                const [publicVotes, privateVotes] = await db.getAll(
                    ...collections.map((name) => event.collection(name).doc(id))
                )
                return mergeComments(
                    publicVotes.data(),
                    getComments(privateVotes?.data())
                )
            })
        )
    // An event which never had the setting only has public votes. It is read
    // after them: they may have been made private in the meantime.
    const publicVotes =
        project.privateComments === undefined
            ? await readVotes(PUBLIC_VOTES_COLLECTION)
            : undefined
    const votes =
        publicVotes && (await event.get()).data()?.privateComments === undefined
            ? publicVotes
            : await readVotes(PUBLIC_VOTES_COLLECTION, PRIVATE_VOTES_COLLECTION)

    return sessions.map((session, index) => {
        const speakersName = (session.speakers || [])
            .map((speakerId) => data.speakers?.[speakerId]?.name)
            .filter((name): name is string => !!name)
            .join(', ')

        const voteColumns = Object.entries(votes[index]).reduce<
            Record<string, string | number | null>
        >((acc, [key, value]) => {
            const voteItem = voteItemsById.get(key)
            if (voteItem?.name && voteItem.scale && isScaleCounts(value)) {
                Object.assign(
                    acc,
                    Object.fromEntries(
                        toScaleColumns(
                            toScaleName(voteItem),
                            voteItem.scale,
                            value
                        )
                    )
                )
            } else if (voteItem?.name) {
                acc[voteItem.name] = voteValueToColumn(value)
            }
            return acc
        }, {})

        return {
            sessionId: session.id,
            title: session.title,
            speakers: (session.speakers || []).join(', '),
            speakersName,
            tags: (session.tags || []).join(', '),
            trackTitle: session.trackTitle,
            ...voteColumns,
        }
    })
}

// Load the event's public sessions/speakers JSON, turning a bad/expired URL or
// unparseable body into a 400 instead of an opaque 500.
const fetchEventData = async (jsonUrl: string): Promise<OpenFeedbackData> => {
    let response: Response
    try {
        response = await fetch(jsonUrl)
    } catch {
        throw new BadRequestError(
            'Could not reach the event public data URL (config.jsonUrl).'
        )
    }
    if (!response.ok) {
        throw new BadRequestError(
            `The event public data URL returned ${response.status}.`
        )
    }
    try {
        return (await response.json()) as OpenFeedbackData
    } catch {
        throw new BadRequestError(
            'The event public data URL did not return valid JSON.'
        )
    }
}
