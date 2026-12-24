import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import { fireStoreMainInstance } from '../../../firebase.ts'
import type { AggregatedTalkVotes } from '../../../core/models'

// The functions write the comments of an event with `privateComments` in
// privateSessionVotes, only readable by the organizers, instead of
// sessionVotes. Both are always read: a switch of the setting takes a moment
// to move the comments.
const VOTES_COLLECTIONS = ['sessionVotes', 'privateSessionVotes'] as const

/** The votes of a talk, its private comments put back next to its counts. */
export const mergeTalkVotes = (
    publicVotes: AggregatedTalkVotes | undefined,
    privateVotes: AggregatedTalkVotes | undefined
): AggregatedTalkVotes => {
    const merged: AggregatedTalkVotes = { ...publicVotes }
    for (const [voteItemId, comments] of Object.entries(privateVotes ?? {})) {
        const current = merged[voteItemId]
        merged[voteItemId] =
            typeof current === 'object' && typeof comments === 'object'
                ? { ...current, ...comments }
                : comments
    }
    return merged
}

/** The aggregated votes of every talk of an event, keyed by talk id. */
export const fetchProjectTalkVotes = async (
    projectId: string
): Promise<Record<string, AggregatedTalkVotes>> => {
    const snapshots = await Promise.all(
        VOTES_COLLECTIONS.map((name) =>
            getDocs(
                collection(fireStoreMainInstance, 'projects', projectId, name)
            )
        )
    )
    const talkVotes: Record<string, AggregatedTalkVotes> = {}
    for (const { docs } of snapshots) {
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
    const [publicVotes, privateVotes] = await Promise.all(
        VOTES_COLLECTIONS.map((name) =>
            getDoc(
                doc(fireStoreMainInstance, 'projects', projectId, name, talkId)
            ).then(
                (snapshot) => snapshot.data() as AggregatedTalkVotes | undefined
            )
        )
    )
    return mergeTalkVotes(publicVotes, privateVotes)
}
