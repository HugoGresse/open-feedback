import { randomUUID } from 'node:crypto'
import {
    type DocumentReference,
    FieldValue,
    Timestamp,
} from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import {
    type DatedVoteSummary,
    isVoteSummaryFresh,
    parseVoteSummary,
    type VoteSummary,
} from './voteSummary'

/** A refresh still running after this long was killed with its function. */
export const REFRESH_TIMEOUT_SECONDS = 120

/** `projects/{projectId}/private/voteSummary` */
interface VoteSummaryDoc {
    computedAt?: Timestamp
    /** Votes read, whatever their status. */
    voteCount?: number
    /** JSON: a map would reach the limit of index entries per document. */
    summary?: string
    savedRefreshId?: string
    /** Both set while a function refreshes the summary. */
    refreshId?: string
    refreshStartedAt?: Timestamp
}

export interface StoredVoteSummary extends DatedVoteSummary {
    voteCount: number
}

export interface RefreshClaim {
    refreshId: string
    startedAt: Timestamp
}

export type ClaimResult =
    | { status: 'fresh'; stored: StoredVoteSummary }
    | { status: 'refreshing' }
    | {
          status: 'claimed'
          claim: RefreshClaim
          stored: StoredVoteSummary | null
      }

export const getVoteSummaryRef = (
    projectRef: DocumentReference
): DocumentReference => projectRef.collection('private').doc('voteSummary')

// The SDK runs a transaction again when the answer to its commit is lost, so
// each one has to recognise what it already wrote.

/** Lets only one caller at a time refresh a summary that is too old. */
export const claimRefresh = (
    projectRef: DocumentReference,
    ref: DocumentReference
): Promise<ClaimResult> => {
    const now = Date.now()
    const claim: RefreshClaim = {
        refreshId: randomUUID(),
        startedAt: Timestamp.fromMillis(now),
    }
    return ref.firestore.runTransaction(async (transaction) => {
        const doc = (await transaction.get(ref)).data() as
            | VoteSummaryDoc
            | undefined
        const stored = toStoredVoteSummary(doc)
        if (doc?.refreshId === claim.refreshId) {
            return { status: 'claimed', claim, stored }
        }
        if (stored && isVoteSummaryFresh(stored, now)) {
            return { status: 'fresh', stored }
        }
        const refreshAge = now - (doc?.refreshStartedAt?.toMillis() ?? 0)
        if (Math.abs(refreshAge) < REFRESH_TIMEOUT_SECONDS * 1000) {
            return { status: 'refreshing' }
        }
        // The event may have been deleted while this caller was waiting
        if (!(await transaction.get(projectRef)).exists) {
            throw new HttpsError('not-found', 'Project has not been found.')
        }
        transaction.set(
            ref,
            { refreshId: claim.refreshId, refreshStartedAt: claim.startedAt },
            { merge: true }
        )
        return { status: 'claimed', claim, stored }
    })
}

/**
 * Refuses to save when the claim is gone: the votes were reset or the event
 * was deleted since they were read.
 */
export const saveVoteSummary = (
    ref: DocumentReference,
    { refreshId, startedAt }: RefreshClaim,
    summary: VoteSummary,
    voteCount: number
): Promise<void> =>
    ref.firestore.runTransaction(async (transaction) => {
        const doc = (await transaction.get(ref)).data() as
            | VoteSummaryDoc
            | undefined
        if (doc?.savedRefreshId === refreshId) {
            return
        }
        if (doc?.refreshId !== refreshId) {
            throw new HttpsError(
                'aborted',
                'The votes were reset during the refresh.'
            )
        }
        transaction.set(ref, {
            computedAt: startedAt,
            voteCount,
            summary: JSON.stringify(summary),
            savedRefreshId: refreshId,
        })
    })

export const releaseClaim = (
    ref: DocumentReference,
    { refreshId }: RefreshClaim
): Promise<void> =>
    ref.firestore.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref)
        if (snapshot.data()?.refreshId === refreshId) {
            transaction.update(ref, {
                refreshId: FieldValue.delete(),
                refreshStartedAt: FieldValue.delete(),
            })
        }
    })

const toStoredVoteSummary = (
    doc: VoteSummaryDoc | undefined
): StoredVoteSummary | null => {
    const summary = parseVoteSummary(doc?.summary)
    return doc?.computedAt && summary
        ? {
              computedAt: doc.computedAt.toMillis(),
              voteCount: doc.voteCount ?? 0,
              summary,
          }
        : null
}
