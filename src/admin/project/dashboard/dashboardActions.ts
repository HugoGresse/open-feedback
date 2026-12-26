import {
    type DashboardTalkVotes,
    GET_TALK_VOTES_ERROR,
    GET_TALK_VOTES_SUCCESS,
} from './dashboardActionTypes'
import { fireStoreMainInstance } from '../../../firebase.ts'
import { collection, getDocs } from 'firebase/firestore'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import type { AppThunk } from '../../../store'
import type { AggregatedTalkVotes } from '../../../core/models'

/** Reads the `sessionVotes` documents of a project, keyed by talk id. */
export const fetchTalkVotes = (
    projectId: string
): Promise<Record<string, DashboardTalkVotes>> =>
    getDocs(
        collection(fireStoreMainInstance, 'projects', projectId, 'sessionVotes')
    ).then((snapshots) => {
        const talkVotes: Record<string, DashboardTalkVotes> = {}
        snapshots.forEach((doc) => {
            talkVotes[doc.id] = {
                id: doc.id,
                votes: doc.data() as AggregatedTalkVotes,
            }
        })
        return talkVotes
    })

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
