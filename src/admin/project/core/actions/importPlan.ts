import type {
    EventData,
    SessionData,
    SpeakerData,
} from '../../../../core/setupType/eventDataNormalization'

export interface ExistingIds {
    talks: ReadonlySet<string>
    speakers: ReadonlySet<string>
}

export interface ChangeCount {
    added: number
    updated: number
}

export interface ImportPlan {
    talks: ChangeCount
    speakers: ChangeCount
    /** Speakers of the imported talks found neither in the file nor in the event. */
    missingSpeakers: number
    warnings: string[]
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
    warnings: string[] = []
): ImportPlan => {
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
        missingSpeakers: [...referencedSpeakers].filter(
            (id) => !knownSpeakers.has(id)
        ).length,
        warnings,
    }
}

// Firestore's rules for document ids. Checked up front, so a bad id gives a
// clear error instead of failing halfway through the import.
const isValidDocId = (id: string): boolean =>
    id.length > 0 && !id.includes('/') && !/^(\.\.?|__.*__)$/.test(id)

const assertValidIds = (ids: string[], kind: string): void => {
    const invalid = ids.filter((id) => !isValidDocId(id))
    if (invalid.length > 0) {
        throw new Error(
            `Invalid ${kind} id(s) (empty, reserved or containing "/"): ${invalid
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
