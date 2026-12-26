import { isValidDocId } from '../../../../core/setupType/eventDataProblems'
import type {
    EventData,
    SessionData,
    SpeakerData,
} from '../../../../core/setupType/eventDataNormalization'

export interface ExistingIds {
    talks: ReadonlySet<string>
    speakers: ReadonlySet<string>
}

export const NO_EXISTING_IDS: ExistingIds = {
    talks: new Set(),
    speakers: new Set(),
}

export interface ChangeCount {
    added: number
    updated: number
}

export interface ImportPlan {
    talks: ChangeCount
    speakers: ChangeCount
    /** Added talks whose id has votes, left by a deleted talk. */
    talksWithFormerVotes: number
    /** Speakers of the imported talks found neither in the file nor in the event. */
    missingSpeakers: number
    speakersWithoutPhoto: boolean
}

const countChanges = (
    ids: string[],
    existingIds: ReadonlySet<string>
): ChangeCount => {
    const updated = ids.filter((id) => existingIds.has(id)).length
    return { added: ids.length - updated, updated }
}

export const getImportedTalks = (data: EventData): SessionData[] =>
    Object.values(data.sessions ?? {})

export const getImportedSpeakers = (data: EventData): SpeakerData[] =>
    Object.values(data.speakers ?? {})

export const buildImportPlan = (
    data: EventData,
    existing: ExistingIds,
    talkIdsWithVotes: ReadonlySet<string> = new Set()
): Omit<ImportPlan, 'speakersWithoutPhoto'> => {
    const talks = getImportedTalks(data)
    const speakerIds = getImportedSpeakers(data).map(({ id }) => id)
    const knownSpeakers = new Set([...speakerIds, ...existing.speakers])
    const referencedSpeakers = new Set(
        talks.flatMap(({ speakers }) =>
            Array.isArray(speakers) ? (speakers as string[]) : []
        )
    )

    return {
        talks: countChanges(
            talks.map(({ id }) => id),
            existing.talks
        ),
        speakers: countChanges(speakerIds, existing.speakers),
        talksWithFormerVotes: talks.filter(
            ({ id }) => !existing.talks.has(id) && talkIdsWithVotes.has(id)
        ).length,
        missingSpeakers: [...referencedSpeakers].filter(
            (id) => !knownSpeakers.has(id)
        ).length,
    }
}

// Checked up front, so a bad id does not fail halfway through the import.
const assertValidIds = (ids: string[], kind: string): void => {
    const invalid = ids.filter((id) => !isValidDocId(id))
    if (invalid.length > 0) {
        throw new Error(
            `Invalid ${kind} id(s) (empty, reserved, too long or containing "/"): ${invalid
                .slice(0, 5)
                .map((id) => `"${id}"`)
                .join(', ')}`
        )
    }
}

export const assertValidEventIds = (data: EventData): void => {
    assertValidIds(
        getImportedSpeakers(data).map(({ id }) => id),
        'speaker'
    )
    assertValidIds(
        getImportedTalks(data).map(({ id }) => id),
        'talk'
    )
}
