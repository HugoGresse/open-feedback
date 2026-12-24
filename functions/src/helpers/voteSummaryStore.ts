import {
    type DocumentReference,
    FieldValue,
    type Firestore,
    Timestamp,
} from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import {
    type DatedVoteSummary,
    isVoteSummaryFresh,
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
    /** Set while a function refreshes the summary. */
    refreshStartedAt?: Timestamp
}

export interface StoredVoteSummary extends DatedVoteSummary {
    voteCount: number
}

export type RefreshClaim =
    | { status: 'fresh'; stored: StoredVoteSummary }
    | { status: 'refreshing' }
    | {
          status: 'claimed'
          startedAt: Timestamp
          stored: StoredVoteSummary | null
      }

export const getVoteSummaryRef = (
    db: Firestore,
    projectId: string
): DocumentReference =>
    db
        .collection('projects')
        .doc(projectId)
        .collection('private')
        .doc('voteSummary')

/** Lets only one caller at a time refresh a summary that is too old. */
export const claimRefresh = (
    ref: DocumentReference,
    now = Date.now()
): Promise<RefreshClaim> =>
    ref.firestore.runTransaction(async (transaction) => {
        const doc = (await transaction.get(ref)).data() as
            | VoteSummaryDoc
            | undefined
        const stored = toStoredVoteSummary(doc)
        if (stored && isVoteSummaryFresh(stored.computedAt, now)) {
            return { status: 'fresh', stored }
        }
        const refreshAge = now - (doc?.refreshStartedAt?.toMillis() ?? 0)
        if (Math.abs(refreshAge) < REFRESH_TIMEOUT_SECONDS * 1000) {
            return { status: 'refreshing' }
        }
        const startedAt = Timestamp.fromMillis(now)
        transaction.set(ref, { refreshStartedAt: startedAt }, { merge: true })
        return { status: 'claimed', startedAt, stored }
    })

/**
 * Refuses to save when the claim is gone: the votes were reset or the event
 * was deleted since they were read.
 */
export const saveVoteSummary = (
    ref: DocumentReference,
    startedAt: Timestamp,
    summary: VoteSummary,
    voteCount: number
): Promise<void> =>
    ref.firestore.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref)
        if (!isClaimedAt(snapshot.data(), startedAt)) {
            throw new HttpsError(
                'aborted',
                'The votes were reset during the refresh.'
            )
        }
        transaction.set(ref, {
            computedAt: startedAt,
            voteCount,
            summary: JSON.stringify(summary),
        })
    })

export const releaseClaim = (
    ref: DocumentReference,
    startedAt: Timestamp
): Promise<void> =>
    ref.firestore.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref)
        if (isClaimedAt(snapshot.data(), startedAt)) {
            transaction.update(ref, { refreshStartedAt: FieldValue.delete() })
        }
    })

const isClaimedAt = (
    doc: VoteSummaryDoc | undefined,
    startedAt: Timestamp
): boolean => !!doc?.refreshStartedAt?.isEqual(startedAt)

const toStoredVoteSummary = (
    doc: VoteSummaryDoc | undefined
): StoredVoteSummary | null =>
    doc?.computedAt && doc.summary
        ? {
              computedAt: doc.computedAt.toMillis(),
              voteCount: doc.voteCount ?? 0,
              summary: JSON.parse(doc.summary),
          }
        : null
