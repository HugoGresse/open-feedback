// Shared normalization for the OpenFeedback JSON event model
// ({ sessions, speakers }). Mirrors the cleanup historically done in
// JsonUrlApi: coerce ids to strings, and so the entries of the session
// speakers/tags arrays, dropping those that are neither text nor numbers. Used by both the JSON-file validation
// (JsonImportApi) and the Firestore import action so both see identical data.

import {
    type EventDataProblem,
    findEventDataProblems,
    toBoolean,
    toId,
} from './eventDataProblems'

export interface SpeakerData {
    id: string
    [key: string]: unknown
}

export interface SessionData {
    id: string
    speakers?: unknown
    tags?: unknown
    [key: string]: unknown
}

export interface EventData {
    sessions?: Record<string, SessionData>
    speakers?: Record<string, SpeakerData>
    [key: string]: unknown
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

// A list of blanks only, as [""], is not filled: it differs from an empty list,
// which empties the current one when a talk is updated.
const toReferences = (value: unknown): unknown => {
    if (!Array.isArray(value)) return value
    const references = value.map(toId).filter((reference) => reference !== '')
    return references.length === 0 && value.length > 0 ? undefined : references
}

export const normalizeEventData = (
    data: EventData | null | undefined
): EventData => {
    const sessions: Record<string, SessionData> = {}
    Object.values(data?.sessions || {}).forEach((session) => {
        // Skip non-object entries (e.g. a stray string/number/null) so a
        // malformed paste surfaces as a validation result, not a crash.
        if (!isObject(session)) {
            return
        }
        const id = toId(session.id)
        sessions[id] = {
            ...session,
            id,
            speakers: toReferences(session.speakers),
            tags: toReferences(session.tags),
            hideInFeedback: toBoolean(session.hideInFeedback),
        }
    })

    const speakers: Record<string, SpeakerData> = {}
    Object.values(data?.speakers || {}).forEach((speaker) => {
        if (!isObject(speaker)) {
            return
        }
        const id = toId(speaker.id)
        speakers[id] = {
            ...speaker,
            id,
        }
    })

    return {
        ...data,
        sessions,
        speakers,
    }
}

export interface ParseResult {
    data: EventData | null
    error: string | null
    problems: EventDataProblem[]
}

// Parse raw JSON text (file contents or pasted text) into normalized event
// data. Returns a friendly error string instead of throwing so the form can
// surface it inline.
export const parseEventJson = (text: string): ParseResult => {
    if (!text || !text.trim()) {
        return { data: null, error: null, problems: [] }
    }
    let parsed: unknown
    try {
        parsed = JSON.parse(text)
    } catch (e) {
        return { data: null, error: (e as Error).message, problems: [] }
    }
    if (!isObject(parsed)) {
        return {
            data: null,
            error: 'The JSON must be an object (with "sessions" and "speakers" keys).',
            problems: [],
        }
    }
    return {
        data: normalizeEventData(parsed as EventData),
        error: null,
        problems: findEventDataProblems(parsed),
    }
}
