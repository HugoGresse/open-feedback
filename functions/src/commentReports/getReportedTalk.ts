import { setTimeout as wait } from 'node:timers/promises'
import type { ReportedProject } from './getReportedComment'
import { getTalkSource } from './talkSources'

const MAX_SPEAKERS = 20
/** Leaves the function the time to send the emails. */
export const TALK_DEADLINE_MS = 15_000

export interface ReportedTalk {
    title?: string
    startTime?: string
    speakerNames: string[]
}

const toText = (value: unknown): string | undefined =>
    typeof value === 'string' && value.trim() ? value.trim() : undefined

const toSpeakerIds = (speakers: unknown): string[] =>
    (Array.isArray(speakers) ? speakers : [])
        .filter((id) => typeof id === 'string' || typeof id === 'number')
        .map(String)
        // A path would read another document
        .filter((id) => id && !id.includes('/'))
        .slice(0, MAX_SPEAKERS)

const logFailure = (error: unknown) => {
    console.warn('> reportComment talk details not read', String(error))
    return undefined
}

const readTalk = async (
    project: ReportedProject,
    talkId: string
): Promise<ReportedTalk> => {
    const source = getTalkSource(project)
    const talk = await source.readTalk(talkId).catch(logFailure)
    const speakers = await Promise.all(
        toSpeakerIds(talk?.speakers).map((speakerId) =>
            source.readSpeaker(speakerId).catch(logFailure)
        )
    )
    return {
        title: toText(talk?.title),
        startTime: toText(talk?.startTime),
        speakerNames: speakers.flatMap(
            (speaker) => toText(speaker?.name) ?? []
        ),
    }
}

/**
 * The details of the talk for the email. They can be on a server of the
 * organizer: the comment is worth reporting without them.
 */
export const getReportedTalk = (
    project: ReportedProject,
    talkId: string
): Promise<ReportedTalk> =>
    Promise.race([
        readTalk(project, talkId),
        wait(TALK_DEADLINE_MS, { speakerNames: [] }, { ref: false }),
    ])
