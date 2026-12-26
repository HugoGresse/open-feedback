import * as admin from 'firebase-admin'
import { findLast, has } from 'lodash'
import { fetchJson } from '../helpers/fetchJson'
import type { ReportedProject } from './getReportedComment'

type Data = Record<string, unknown>

/** Where an event keeps its talks: nothing it returns is validated. */
export interface TalkSource {
    readTalk: (talkId: string) => Promise<Data | undefined>
    readSpeaker: (speakerId: string) => Promise<Data | undefined>
}

const getStoredSource = (projectId: string): TalkSource => {
    const event = admin.firestore().collection('projects').doc(projectId)
    const read = async (collection: string, id: string) =>
        (await event.collection(collection).doc(id).get()).data()
    return {
        readTalk: (talkId) => read('talks', talkId),
        readSpeaker: (speakerId) => read('speakers', speakerId),
    }
}

// As in the voter app, the id of an entry comes before its key, and can be a
// number
const findById = (entries: Data | undefined, id: string) =>
    (findLast(entries, (entry) => String((entry as Data | null)?.id) === id) ??
        (has(entries, [id]) ? entries?.[id] : undefined)) as Data | undefined

const getJsonUrlSource = (jsonUrl: string): TalkSource => {
    let data: Promise<Record<string, Data | undefined>> | undefined
    const load = () => {
        data ??= fetchJson(jsonUrl) as NonNullable<typeof data>
        return data
    }
    return {
        readTalk: async (talkId) => findById((await load()).sessions, talkId),
        readSpeaker: async (speakerId) =>
            findById((await load()).speakers, speakerId),
    }
}

interface FirestoreRestValue {
    stringValue?: string
    arrayValue?: { values?: FirestoreRestValue[] }
}

const fromRestValue = ({ stringValue, arrayValue }: FirestoreRestValue) =>
    stringValue ?? arrayValue?.values?.map((value) => value.stringValue)

/**
 * A Hoverboard event is the public Firestore database of another Firebase
 * project. Its API key is not sent: it is not needed, and it may only be
 * allowed on the website of the event.
 */
const getHoverboardSource = (firebaseProjectId: string): TalkSource => {
    const read = async (...path: string[]): Promise<Data> => {
        const { fields = {} } = (await fetchJson(
            `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}/databases/(default)/documents/${path.map(encodeURIComponent).join('/')}`
        )) as { fields?: Record<string, FirestoreRestValue> }
        return Object.fromEntries(
            Object.entries(fields).map(([name, value]) => [
                name,
                fromRestValue(value),
            ])
        )
    }
    return {
        readTalk: (talkId) => read('sessions', talkId),
        readSpeaker: (speakerId) => read('speakers', speakerId),
    }
}

export const getTalkSource = ({
    id,
    setupType,
    config,
}: ReportedProject): TalkSource => {
    if (setupType === 'jsonurl' && config?.jsonUrl) {
        return getJsonUrlSource(config.jsonUrl)
    }
    if (setupType === 'hoverboardv2' && config?.projectId) {
        return getHoverboardSource(config.projectId)
    }
    return getStoredSource(id)
}
