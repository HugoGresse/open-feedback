import {
    collection,
    doc,
    getDoc,
    getDocs,
    orderBy,
    query,
    type Timestamp,
} from 'firebase/firestore'
import {
    createVoteTally,
    type DatedVoteSummary,
    isVoteSummaryFresh,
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
    return stored?.computedAt && stored.summary
        ? {
              computedAt: stored.computedAt.toMillis(),
              summary: JSON.parse(stored.summary),
          }
        : null
}

/** One billed read per vote: only without the function and a stored summary. */
const summarizeEveryVote = async (
    projectId: string,
    voteItemIds: string[]
): Promise<DatedVoteSummary> => {
    const computedAt = Date.now()
    const votes = await getDocs(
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
        const { createdAt, ...vote } = snapshot.data() as Omit<
            Vote,
            'createdAt'
        > & { createdAt: Timestamp | null }
        tally.add({ ...vote, createdAtMs: createdAt?.toMillis() ?? null })
    })
    return { summary: tally.toSummary(), computedAt }
}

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
        const dispatchIfStillSelected = (action: DashboardAction) => {
            if (getSelectedProjectIdSelector(getState()) === projectId) {
                dispatch(action)
            }
        }

        dispatch({ type: GET_VOTE_SUMMARY_START })

        // Super admins cannot read it directly, only through the function.
        const stored = await fetchStoredVoteSummary(projectId).catch(() => null)
        if (stored) {
            dispatchIfStillSelected({
                type: GET_VOTE_SUMMARY_SUCCESS,
                payload: stored,
            })
            if (isVoteSummaryFresh(stored.computedAt, Date.now())) {
                return
            }
        }

        try {
            const voteItems =
                getSelectedProjectSelector(getState())?.voteItems ?? []
            const payload = await functions
                .refreshVoteSummary({ projectId })
                .then(({ data }) => data)
                .catch((error: unknown) => {
                    if (stored) {
                        throw error
                    }
                    return summarizeEveryVote(
                        projectId,
                        voteItems.map(({ id }) => id)
                    )
                })
            dispatchIfStillSelected({ type: GET_VOTE_SUMMARY_SUCCESS, payload })
        } catch (error) {
            dispatchIfStillSelected({
                type: GET_VOTE_SUMMARY_ERROR,
                payload: String(error),
            })
        }
    }
