import {
    collection,
    doc,
    getDocsFromServer,
    serverTimestamp,
    writeBatch,
} from 'firebase/firestore'
import { chunk, omitBy } from 'es-toolkit'
import { fireStoreMainInstance } from '../../../../firebase'
import type { AppThunk } from '../../../../store'
import {
    type EventData,
    normalizeEventData,
    type SessionData,
    type SpeakerData,
} from '../../../../core/setupType/eventDataNormalization'
import { addNotification } from '../../../notification/notifcationActions'
import { countTalkVotes, type SessionVotes } from '../../talks/talkVoteCount'
import {
    assertValidEventIds,
    type ExistingIds,
    getImportedSpeakers,
    getImportedTalks,
    NO_EXISTING_IDS,
} from './importPlan'

// Firestore caps a write batch at 500 operations; stay under it.
const BATCH_LIMIT = 450

export interface ImportSummary {
    talkCount: number
    speakerCount: number
}

interface ImportWrite {
    kind: keyof ExistingIds
    id: string
    fields: Record<string, unknown>
}

/** A batch failed: the ones before it, counted in `written`, are saved. */
export class ImportInterruptedError extends Error {
    readonly written: ImportSummary

    constructor(written: ImportSummary, cause: unknown) {
        super(
            `${written.talkCount} talk(s) and ${written.speakerCount} speaker(s) were written before the failure: ${cause}`,
            { cause }
        )
        this.name = 'ImportInterruptedError'
        this.written = written
    }
}

const getCollection = (
    projectId: string,
    kind: keyof ExistingIds | 'sessionVotes'
) => collection(doc(fireStoreMainInstance, 'projects', projectId), kind)

// From the server only: offline, the cache would answer that nothing exists.
const readDocs = async (
    projectId: string,
    kind: keyof ExistingIds | 'sessionVotes'
) => (await getDocsFromServer(getCollection(projectId, kind))).docs

const readIds = async (projectId: string, kind: keyof ExistingIds) =>
    new Set((await readDocs(projectId, kind)).map(({ id }) => id))

export const readExistingIds = async (
    projectId: string
): Promise<ExistingIds> => {
    const [talks, speakers] = await Promise.all([
        readIds(projectId, 'talks'),
        readIds(projectId, 'speakers'),
    ])
    return { talks, speakers }
}

export const readTalkIdsWithVotes = async (projectId: string) =>
    new Set(
        (await readDocs(projectId, 'sessionVotes'))
            .filter((votes) => countTalkVotes(votes.data() as SessionVotes) > 0)
            .map(({ id }) => id)
    )

// What the talk panel of the admin stores for the fields left empty.
const TALK_DEFAULTS = { trackTitle: '', tags: [], speakers: [] }

const toImportWrite = (
    kind: keyof ExistingIds,
    item: SessionData | SpeakerData,
    existingIds: ReadonlySet<string>
): ImportWrite => {
    const isNew = !existingIds.has(item.id)
    return {
        kind,
        id: item.id,
        fields: {
            ...(isNew && kind === 'talks' && TALK_DEFAULTS),
            ...omitBy(
                item,
                (value, key) =>
                    value == null || value === '' || key === 'createdAt'
            ),
            ...(isNew && { createdAt: serverTimestamp() }),
            updatedAt: serverTimestamp(),
        },
    }
}

const countWrites = (writes: ImportWrite[]): ImportSummary => {
    const talkCount = writes.filter(({ kind }) => kind === 'talks').length
    return { talkCount, speakerCount: writes.length - talkCount }
}

/**
 * Writes the talks and speakers of a JSON event into the subcollections of the
 * event, with the JSON ids as document ids: a talk keeps its votes, and
 * session.speakers references stay valid. An existing document is merged and
 * keeps its creation date, and the fields the file lacks or leaves blank.
 * Nothing is ever deleted.
 *
 * Firestore only refuses a write for good: without a connection, it waits. So
 * `onProgress` gets what is saved after each batch.
 *
 * @throws ImportInterruptedError when a batch fails. Importing again is safe.
 */
export const writeEventData = async (
    projectId: string,
    rawData: EventData,
    existing: ExistingIds,
    onProgress: (written: ImportSummary) => void = () => {}
): Promise<ImportSummary> => {
    const data = normalizeEventData(rawData)
    assertValidEventIds(data)

    // Speakers first so talk.speakers references resolve immediately.
    const writes = [
        ...getImportedSpeakers(data).map((speaker) =>
            toImportWrite('speakers', speaker, existing.speakers)
        ),
        ...getImportedTalks(data).map((talk) =>
            toImportWrite('talks', talk, existing.talks)
        ),
    ]

    // set() throws on a value Firestore cannot store: every batch is filled
    // before the first one is committed.
    const batches = chunk(writes, BATCH_LIMIT).map((batchWrites) => {
        const batch = writeBatch(fireStoreMainInstance)
        batchWrites.forEach(({ kind, id, fields }) => {
            batch.set(doc(getCollection(projectId, kind), id), fields, {
                merge: true,
            })
        })
        return batch
    })

    let written: ImportSummary = { talkCount: 0, speakerCount: 0 }
    for (const [index, batch] of batches.entries()) {
        try {
            await batch.commit()
        } catch (error) {
            throw new ImportInterruptedError(written, error)
        }
        written = countWrites(writes.slice(0, (index + 1) * BATCH_LIMIT))
        onProgress(written)
    }

    return written
}

/** Fills an event that was just created with the content of a JSON file. */
export const importEventData =
    (projectId: string, rawData: EventData): AppThunk<Promise<ImportSummary>> =>
    async (dispatch) => {
        try {
            return await writeEventData(projectId, rawData, NO_EXISTING_IDS)
        } catch (err) {
            dispatch(
                addNotification({
                    type: 'error',
                    i18nkey: 'project.importFail',
                    message: (err as Error).toString(),
                })
            )
            throw err
        }
    }
