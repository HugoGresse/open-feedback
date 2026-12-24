// Problems of an imported JSON event that normalizeEventData would hide, as it
// indexes the entries by id: they are looked for in the raw data.

export type EventDataProblemCode =
    | 'invalidEntry'
    | 'invalidId'
    | 'duplicateId'
    | 'invalidReference'

export interface EventDataProblem {
    code: EventDataProblemCode
    /** The entries concerned: their id, or their key when the id is the problem. */
    entries: string[]
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

/** Text of an id or reference, numbers included, or an empty text. */
export const toId = (id: unknown): string =>
    typeof id === 'string' || typeof id === 'number' ? `${id}` : ''

const MAX_ID_BYTES = 1500

/** Firestore's rules for document ids. */
export const isValidDocId = (id: string): boolean =>
    id.length > 0 &&
    !id.includes('/') &&
    !/^(\.\.?|__.*__)$/.test(id) &&
    new TextEncoder().encode(id).length <= MAX_ID_BYTES

const isValidReferenceList = (list: unknown): boolean =>
    !Array.isArray(list) ||
    list.every((item) => item === null || toId(item) !== '')

const findDuplicates = (ids: string[]): string[] => [
    ...new Set(ids.filter((id, index) => ids.indexOf(id) !== index)),
]

const findCollectionProblems = (collection: unknown): EventDataProblem[] => {
    const entries = Object.entries(collection ?? {})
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
                        !isValidReferenceList(entry.speakers) ||
                        !isValidReferenceList(entry.tags)
                )
                .map(({ key }) => key),
        },
    ].filter((problem) => problem.entries.length > 0)
}

export const findEventDataProblems = (data: {
    sessions?: unknown
    speakers?: unknown
}): EventDataProblem[] => [
    ...findCollectionProblems(data.sessions),
    ...findCollectionProblems(data.speakers),
]
