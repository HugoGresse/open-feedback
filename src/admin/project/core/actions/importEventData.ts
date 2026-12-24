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
import {
    assertValidEventIds,
    type ExistingIds,
    getImportedSpeakers,
    getImportedTalks,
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
            `${written.talkCount} talk(s) and ${written.speakerCount} speaker(s) were written before the failure: ${cause instanceof Error ? cause.message : cause}`,
            { cause }
        )
        this.name = 'ImportInterruptedError'
        this.written = written
    }
}

const getCollection = (projectId: string, kind: keyof ExistingIds) =>
    collection(doc(fireStoreMainInstance, 'projects', projectId), kind)

// From the server only: offline, the cache would answer that nothing exists.
const readIds = async (projectId: string, kind: keyof ExistingIds) => {
    const snapshot = await getDocsFromServer(getCollection(projectId, kind))
    return new Set(snapshot.docs.map(({ id }) => id))
}

export const readExistingIds = async (
    projectId: string
): Promise<ExistingIds> => {
    const [talks, speakers] = await Promise.all([
        readIds(projectId, 'talks'),
        readIds(projectId, 'speakers'),
    ])
    return { talks, speakers }
}

const toImportWrite = (
    kind: keyof ExistingIds,
    item: SessionData | SpeakerData,
    existingIds: ReadonlySet<string>
): ImportWrite => ({
    kind,
    id: item.id,
    fields: {
        ...omitBy(
            item,
            (value, key) => value === undefined || key === 'createdAt'
        ),
        ...(!existingIds.has(item.id) && { createdAt: serverTimestamp() }),
        updatedAt: serverTimestamp(),
    },
})

const countWrites = (writes: ImportWrite[]): ImportSummary => {
    const talkCount = writes.filter(({ kind }) => kind === 'talks').length
    return { talkCount, speakerCount: writes.length - talkCount }
}

/**
 * Writes the talks and speakers of a JSON event into the subcollections of the
 * event, with the JSON ids as document ids: a talk keeps its votes, and
 * session.speakers references stay valid. An existing document is merged and
 * keeps its creation date. Nothing is ever deleted.
 *
 * @throws ImportInterruptedError when a batch fails. Importing again is safe.
 */
export const writeEventData = async (
    projectId: string,
    rawData: EventData
): Promise<ImportSummary> => {
    const data = normalizeEventData(rawData)
    assertValidEventIds(data)
    const existing = await readExistingIds(projectId)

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

    for (const [index, batch] of batches.entries()) {
        try {
            await batch.commit()
        } catch (error) {
            throw new ImportInterruptedError(
                countWrites(writes.slice(0, index * BATCH_LIMIT)),
                error
            )
        }
    }

    return countWrites(writes)
}

/** Fills an event that was just created with the content of a JSON file. */
export const importEventData =
    (projectId: string, rawData: EventData): AppThunk<Promise<ImportSummary>> =>
    async (dispatch) => {
        try {
            return await writeEventData(projectId, rawData)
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
