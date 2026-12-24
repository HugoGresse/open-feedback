import {
    collection,
    doc,
    getDoc,
    getDocsFromServer,
    orderBy,
    query,
    Timestamp,
} from 'firebase/firestore'
import {
    createVoteTally,
    type DatedVoteSummary,
    isVoteSummaryFresh,
    parseVoteSummary,
} from '../../../../functions/src/helpers/voteSummary.ts'
import type { Vote } from '../../../core/models'
import { fireStoreMainInstance, functions } from '../../../firebase.ts'
import type { AppThunk } from '../../../store'
import {
    getSelectedProjectIdSelector,
    getSelectedProjectSelector,
} from '../core/projectSelectors'
import {
    type DashboardAction,
    GET_STORED_VOTE_SUMMARY_SUCCESS,
    GET_VOTE_SUMMARY_ERROR,
    GET_VOTE_SUMMARY_START,
    GET_VOTE_SUMMARY_SUCCESS,
} from './dashboardActionTypes'

const fetchStoredVoteSummary = async (
    projectId: string
): Promise<DatedVoteSummary | null> => {
    const snapshot = await getDoc(
        doc(
            fireStoreMainInstance,
            'projects',
            projectId,
            'private',
            'voteSummary'
        )
    )
    const stored = snapshot.data()
    const summary = parseVoteSummary(stored?.summary)
    return stored?.computedAt && summary
        ? { computedAt: stored.computedAt.toMillis(), summary }
        : null
}

/** One billed read per vote: only while the function is not deployed. */
const summarizeEveryVote = async (
    projectId: string,
    voteItemIds: string[]
): Promise<DatedVoteSummary> => {
    const computedAt = Date.now()
    const votes = await getDocsFromServer(
        query(
            collection(
                fireStoreMainInstance,
                'projects',
                projectId,
                'userVotes'
            ),
            orderBy('createdAt')
        )
    )
    const tally = createVoteTally(voteItemIds)
    votes.forEach((snapshot) => {
        const { createdAt, ...vote } = snapshot.data() as Vote
        tally.add({
            ...vote,
            createdAtMs:
                createdAt instanceof Timestamp ? createdAt.toMillis() : null,
        })
    })
    return { summary: tally.toSummary(), computedAt }
}

/** The browser reports a missing function as an internal error. */
const isFunctionMissing = (error: unknown): boolean =>
    ['functions/internal', 'functions/not-found'].includes(
        (error as { code?: string }).code ?? ''
    )

/**
 * Shows the stored summary of the votes at once, then asks the function for a
 * newer one when it is too old.
 */
export const getVoteSummary =
    (): AppThunk<Promise<void>> => async (dispatch, getState) => {
        const projectId = getSelectedProjectIdSelector(getState())
        if (!projectId) {
            return
        }
        const voteItemIds = (
            getSelectedProjectSelector(getState())?.voteItems ?? []
        ).map(({ id }) => id)
        const dispatchIfStillSelected = (action: DashboardAction) => {
            if (getSelectedProjectIdSelector(getState()) === projectId) {
                dispatch(action)
            }
        }

        dispatch({ type: GET_VOTE_SUMMARY_START })

        let stored: DatedVoteSummary | null = null
        try {
            stored = await fetchStoredVoteSummary(projectId)
            dispatchIfStillSelected({
                type: GET_STORED_VOTE_SUMMARY_SUCCESS,
                payload: stored,
            })
        } catch {
            // Offline, or a super admin: they only read it with the function.
        }

        try {
            const payload =
                stored && isVoteSummaryFresh(stored, Date.now())
                    ? stored
                    : await functions
                          .refreshVoteSummary({ projectId })
                          .then(({ data }) => data)
                          .catch((error: unknown) => {
                              if (stored || !isFunctionMissing(error)) {
                                  throw error
                              }
                              return summarizeEveryVote(projectId, voteItemIds)
                          })
            dispatchIfStillSelected({ type: GET_VOTE_SUMMARY_SUCCESS, payload })
        } catch (error) {
            dispatchIfStillSelected({
                type: GET_VOTE_SUMMARY_ERROR,
                payload: String(error),
            })
        }
    }
