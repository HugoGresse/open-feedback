import {
    type DashboardTalkVotes,
    GET_TALK_VOTES_ERROR,
    GET_TALK_VOTES_SUCCESS,
} from './dashboardActionTypes'
import { fireStoreMainInstance } from '../../../firebase.ts'
import { collection, getDocs } from 'firebase/firestore'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import type { AppThunk } from '../../../store'
import { fetchProjectTalkVotes } from '../votes/talkVotes'

/** Reads the votes of the talks of a project, keyed by talk id. */
export const fetchTalkVotes = async (
    projectId: string
): Promise<Record<string, DashboardTalkVotes>> =>
    Object.fromEntries(
        Object.entries(await fetchProjectTalkVotes(projectId)).map(
            ([id, votes]) => [id, { id, votes }]
        )
    )

export const getTalkVotes = (): AppThunk<Promise<void> | undefined> => {
    return (dispatch, getState) => {
        const projectId = getSelectedProjectIdSelector(getState())

        if (!projectId) {
            return
        }

        return fetchTalkVotes(projectId)
            .then((talkVotes) => {
                dispatch({
                    type: GET_TALK_VOTES_SUCCESS,
                    payload: talkVotes,
                })
            })
            .catch((err: unknown) => {
                dispatch({
                    type: GET_TALK_VOTES_ERROR,
                    payload: String(err),
                })
            })
    }
}
