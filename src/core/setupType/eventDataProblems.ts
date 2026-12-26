// Problems of an imported JSON event that normalizeEventData would hide, as it
// indexes the entries by id: they are looked for in the raw data.

export type EventDataProblemCode =
    | 'invalidEntry'
    | 'invalidId'
    | 'duplicateId'
    | 'invalidReference'
    | 'invalidHideInFeedback'

type CollectionName = 'sessions' | 'speakers'

export interface EventDataProblem {
    code: EventDataProblemCode
    collection: CollectionName
    /** The entries concerned: their id, or their key when the id is the problem. */
    entries: string[]
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

/** Text of an id or reference, numbers included, or an empty text. */
export const toId = (id: unknown): string =>
    typeof id === 'string' || typeof id === 'number' ? `${id}` : ''

/** A boolean written as text, as converters from CSV do, is read as one. */
export const toBoolean = (value: unknown): unknown => {
    if (typeof value !== 'string') return value
    const text = value.trim().toLowerCase()
    return text === 'true' || text === 'false' ? text === 'true' : value
}

const MAX_ID_BYTES = 1500

/** Firestore's rules for document ids. */
export const isValidDocId = (id: string): boolean =>
    id.length > 0 &&
    !id.includes('/') &&
    !/^(\.\.?|__.*__)$/.test(id) &&
    new TextEncoder().encode(id).length <= MAX_ID_BYTES

const isValidReferenceList = (list: unknown): boolean =>
    !Array.isArray(list) ||
    list.every((item) => item === null || item === '' || toId(item) !== '')

const isValidHideInFeedback = (value: unknown): boolean =>
    value == null || value === '' || typeof toBoolean(value) === 'boolean'

const findDuplicates = (ids: string[]): string[] => {
    const seen = new Set<string>()
    const duplicates = new Set<string>()
    for (const id of ids) {
        if (seen.has(id)) duplicates.add(id)
        seen.add(id)
    }
    return [...duplicates]
}

const findCollectionProblems = (
    collection: CollectionName,
    data: unknown
): EventDataProblem[] => {
    // An array starting at 1 has a null first entry: not a mistake
    const entries = Object.entries(data ?? {}).filter(
        ([, entry]) => entry !== null
    )
    const objects = entries.flatMap(([key, entry]) =>
        isObject(entry) ? [{ key, entry, id: toId(entry.id) }] : []
    )

    return [
        {
            code: 'invalidEntry' as const,
            entries: entries
                .filter(([, entry]) => !isObject(entry))
                .map(([key]) => key),
        },
        {
            code: 'invalidId' as const,
            entries: objects
                .filter(({ id }) => !isValidDocId(id))
                .map(({ key }) => key),
        },
        {
            code: 'duplicateId' as const,
            entries: findDuplicates(
                objects.map(({ id }) => id).filter(isValidDocId)
            ),
        },
        {
            code: 'invalidReference' as const,
            entries: objects
                .filter(
                    ({ entry }) =>
                        collection === 'sessions' &&
                        !(
                            isValidReferenceList(entry.speakers) &&
                            isValidReferenceList(entry.tags)
                        )
                )
                .map(({ key }) => key),
        },
        {
            code: 'invalidHideInFeedback' as const,
            entries: objects
                .filter(
                    ({ entry }) =>
                        collection === 'sessions' &&
                        !isValidHideInFeedback(entry.hideInFeedback)
                )
                .map(({ key }) => key),
        },
    ]
        .filter((problem) => problem.entries.length > 0)
        .map((problem) => ({ ...problem, collection }))
}

export const findEventDataProblems = (data: {
    sessions?: unknown
    speakers?: unknown
}): EventDataProblem[] => [
    ...findCollectionProblems('sessions', data.sessions),
    ...findCollectionProblems('speakers', data.speakers),
]
