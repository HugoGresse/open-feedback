import {
    type CollectionReference,
    type Firestore,
    Timestamp,
} from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import type { Project } from '../types/Project'
import {
    createVoteTally,
    type DatedVoteSummary,
    type VoteSummary,
} from './voteSummary'
import {
    claimRefresh,
    getVoteSummaryRef,
    releaseClaim,
    type StoredVoteSummary,
    saveVoteSummary,
} from './voteSummaryStore'

// A vote can be dated slightly before it becomes readable.
const VOTE_DATE_MARGIN_MS = 60 * 1000

interface WaitOptions {
    pollMs: number
    maxWaitMs: number
}

/**
 * Returns the stored summary of the votes, refreshed first when it is too old.
 * While another call refreshes it, waits for that result instead of reading
 * the votes a second time.
 */
export const getFreshVoteSummary = async (
    db: Firestore,
    project: Project,
    { pollMs, maxWaitMs }: WaitOptions = { pollMs: 1000, maxWaitMs: 60_000 }
): Promise<DatedVoteSummary> => {
    const projectRef = db.collection('projects').doc(project.id)
    const ref = getVoteSummaryRef(projectRef)
    const deadline = Date.now() + maxWaitMs

    while (Date.now() < deadline) {
        const result = await claimRefresh(projectRef, ref)
        if (result.status === 'fresh') {
            const { summary, computedAt } = result.stored
            return { summary, computedAt }
        }
        if (result.status === 'claimed') {
            const { claim, stored } = result
            try {
                const { summary, voteCount } = await summarizeVotes(
                    projectRef.collection('userVotes'),
                    project,
                    stored
                )
                await saveVoteSummary(ref, claim, summary, voteCount)
                return { summary, computedAt: claim.startedAt.toMillis() }
            } catch (error) {
                await releaseClaim(ref, claim).catch(console.error)
                throw error
            }
        }
        await new Promise((resolve) => setTimeout(resolve, pollMs))
    }

    throw new HttpsError(
        'deadline-exceeded',
        'The votes are still being counted.'
    )
}

const summarizeVotes = async (
    userVotes: CollectionReference,
    project: Project,
    stored: StoredVoteSummary | null
): Promise<{ summary: VoteSummary; voteCount: number }> => {
    const voteItemIds = (project.voteItems ?? []).map(({ id }) => String(id))

    if (stored && (await isStillValid(userVotes, voteItemIds, stored))) {
        return stored
    }

    const tally = createVoteTally(voteItemIds)
    let voteCount = 0
    const votes = userVotes
        .orderBy('createdAt')
        .select('status', 'userId', 'voteItemId', 'createdAt')
        .stream() as AsyncIterable<FirebaseFirestore.QueryDocumentSnapshot>
    for await (const vote of votes) {
        const { status, userId, voteItemId, createdAt } = vote.data()
        voteCount += 1
        tally.add({
            status,
            userId,
            voteItemId,
            createdAtMs:
                createdAt instanceof Timestamp ? createdAt.toMillis() : null,
        })
    }
    return { summary: tally.toSummary(), voteCount }
}

/**
 * Avoids reading every vote again when none was written since: any change made
 * by the app sets `updatedAt`, and a deleted document changes the count.
 */
const isStillValid = async (
    userVotes: CollectionReference,
    voteItemIds: string[],
    { summary, voteCount, computedAt }: StoredVoteSummary
): Promise<boolean> => {
    if (!voteItemIds.every((id) => id in summary.voteCountByItem)) {
        return false
    }
    const [count, changedVotes] = await Promise.all([
        userVotes.orderBy('createdAt').count().get(),
        userVotes
            .where(
                'updatedAt',
                '>',
                Timestamp.fromMillis(computedAt - VOTE_DATE_MARGIN_MS)
            )
            // Voters choose the date they write
            .where(
                'updatedAt',
                '<=',
                Timestamp.fromMillis(Date.now() + VOTE_DATE_MARGIN_MS)
            )
            .limit(1)
            .get(),
    ])
    return count.data().count === voteCount && changedVotes.empty
}
