import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import { fireStoreMainInstance } from '../../../firebase.ts'
import type { AggregatedTalkVotes, Project } from '../../../core/models'

export const PUBLIC_VOTES = 'sessionVotes'
// Holds the comments of an event with `privateComments`: only its organizers
// can read it
export const PRIVATE_VOTES = 'privateSessionVotes'

/**
 * The current `privateComments` setting, `undefined` for an event which never
 * used it: it has no private votes. Not read from the store, which does not
 * follow the changes made by another organizer.
 */
export const fetchPrivateComments = async (
    projectId: string
): Promise<boolean | undefined> => {
    const project = await getDoc(
        doc(fireStoreMainInstance, 'projects', projectId)
    )
    return (project.data() as Project | undefined)?.privateComments
}

/**
 * The collections to read, in this order, for all the votes of an event. When
 * the setting is switched, the functions move the comments one talk at a time:
 * the collection they leave comes first, so that none is missed in between.
 */
const getVotesCollections = async (projectId: string): Promise<string[]> => {
    const isPrivate = await fetchPrivateComments(projectId)
    if (isPrivate === undefined) {
        return [PUBLIC_VOTES]
    }
    return isPrivate
        ? [PUBLIC_VOTES, PRIVATE_VOTES]
        : [PRIVATE_VOTES, PUBLIC_VOTES]
}

/** The votes of a talk read from two documents: its counts and its comments. */
export const mergeTalkVotes = (
    first: AggregatedTalkVotes | undefined,
    second: AggregatedTalkVotes | undefined
): AggregatedTalkVotes => {
    const merged: AggregatedTalkVotes = { ...first }
    for (const [voteItemId, votes] of Object.entries(second ?? {})) {
        const current = merged[voteItemId]
        merged[voteItemId] =
            typeof current === 'object' && typeof votes === 'object'
                ? { ...current, ...votes }
                : votes
    }
    return merged
}

/** The aggregated votes of every talk of an event, keyed by talk id. */
export const fetchProjectTalkVotes = async (
    projectId: string
): Promise<Record<string, AggregatedTalkVotes>> => {
    const talkVotes: Record<string, AggregatedTalkVotes> = {}
    for (const name of await getVotesCollections(projectId)) {
        const { docs } = await getDocs(
            collection(fireStoreMainInstance, 'projects', projectId, name)
        )
        for (const talk of docs) {
            talkVotes[talk.id] = mergeTalkVotes(
                talkVotes[talk.id],
                talk.data() as AggregatedTalkVotes
            )
        }
    }
    return talkVotes
}

/** The aggregated votes of one talk, `{}` before its first vote. */
export const fetchTalkVotes = async (
    projectId: string,
    talkId: string
): Promise<AggregatedTalkVotes> => {
    let votes: AggregatedTalkVotes = {}
    for (const name of await getVotesCollections(projectId)) {
        const talk = await getDoc(
            doc(fireStoreMainInstance, 'projects', projectId, name, talkId)
        )
        votes = mergeTalkVotes(
            votes,
            talk.data() as AggregatedTalkVotes | undefined
        )
    }
    return votes
}
