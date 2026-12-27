import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import { fireStoreMainInstance } from '../../../firebase.ts'
import type { AggregatedTalkVotes, Project } from '../../../core/models'
import { requireServerAnswer } from '../../../utils/firebaseUtils'
import { isScaleCounts } from '../../../../functions/src/helpers/scaleVotes'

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
const getVotesCollections = (isPrivate: boolean | undefined): string[] => {
    if (isPrivate === undefined) {
        return [PUBLIC_VOTES]
    }
    return isPrivate
        ? [PUBLIC_VOTES, PRIVATE_VOTES]
        : [PRIVATE_VOTES, PUBLIC_VOTES]
}

/** Reads again when the setting was switched meanwhile: the order was wrong. */
const readVotes = async <T>(
    projectId: string,
    read: (collections: string[]) => Promise<T>
): Promise<T> => {
    let isPrivate = await fetchPrivateComments(projectId)
    while (true) {
        const votes = await read(getVotesCollections(isPrivate))
        const current = await fetchPrivateComments(projectId)
        if (current === isPrivate) {
            return votes
        }
        isPrivate = current
    }
}

/**
 * The votes of a talk read from two documents: its counts and its comments,
 * which win over a count left by a vote item that changed type.
 */
export const mergeTalkVotes = (
    first: AggregatedTalkVotes | undefined,
    second: AggregatedTalkVotes | undefined
): AggregatedTalkVotes => {
    const merged: AggregatedTalkVotes = { ...first }
    for (const [voteItemId, votes] of Object.entries(second ?? {})) {
        const current = merged[voteItemId]
        if (typeof current !== 'object' || isScaleCounts(current)) {
            merged[voteItemId] = votes
        } else if (typeof votes === 'object' && !isScaleCounts(votes)) {
            merged[voteItemId] = { ...current, ...votes }
        }
    }
    return merged
}

/** The aggregated votes of every talk of an event, keyed by talk id. */
export const fetchProjectTalkVotes = async (
    projectId: string
): Promise<Record<string, AggregatedTalkVotes>> =>
    readVotes(projectId, async (collections) => {
        const talkVotes: Record<string, AggregatedTalkVotes> = {}
        for (const name of collections) {
            const { docs } = requireServerAnswer(
                await getDocs(
                    collection(
                        fireStoreMainInstance,
                        'projects',
                        projectId,
                        name
                    )
                )
            )
            for (const talk of docs) {
                talkVotes[talk.id] = mergeTalkVotes(
                    talkVotes[talk.id],
                    talk.data() as AggregatedTalkVotes
                )
            }
        }
        return talkVotes
    })

/** The aggregated votes of one talk, `{}` before its first vote. */
export const fetchTalkVotes = async (
    projectId: string,
    talkId: string
): Promise<AggregatedTalkVotes> =>
    readVotes(projectId, async (collections) => {
        let votes: AggregatedTalkVotes = {}
        for (const name of collections) {
            const talk = await getDoc(
                doc(fireStoreMainInstance, 'projects', projectId, name, talkId)
            )
            votes = mergeTalkVotes(
                votes,
                talk.data() as AggregatedTalkVotes | undefined
            )
        }
        return votes
    })
