import {
    GET_TEXT_VOTES_ERROR,
    GET_TEXT_VOTES_SUCCESS,
    HIDE_VOTE_SUCCESS,
    UNHIDE_VOTE_SUCCESS,
} from './moderationActionTypes'
import { fireStoreMainInstance } from '../../../firebase.ts'
import {
    collection,
    doc,
    getDocs,
    query,
    serverTimestamp,
    updateDoc,
    where,
} from 'firebase/firestore'
import { groupBy } from 'es-toolkit'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import { VOTE_STATUS_ACTIVE, VOTE_STATUS_HIDDEN } from '../../../core/contants'
import { addNotification } from '../../notification/notifcationActions'
import type { AppThunk } from '../../../store'
import type { AggregatedTextVote, Vote } from '../../../core/models'
import { fetchProjectTalkVotes } from '../votes/talkVotes'
import type { ModerationTextVote } from './moderationActionTypes'

/**
 * We first get all "active" votes from the aggregation and a second action get the hidden ones. This
 * reduce the request size on userVotes table
 *
 */
export const getTextUserVotes =
    (): AppThunk<Promise<void> | undefined> => (dispatch, getState) => {
        const projectId = getSelectedProjectIdSelector(getState())

        if (!projectId) {
            return
        }

        return fetchProjectTalkVotes(projectId)
            .then((talkVotes) =>
                Object.entries(talkVotes).flatMap(([talkId, talk]) =>
                    Object.values(talk)
                        .filter(
                            (
                                voteItemsVotes
                            ): voteItemsVotes is Record<
                                string,
                                AggregatedTextVote
                            > =>
                                typeof voteItemsVotes === 'object' &&
                                voteItemsVotes !== null
                        )
                        .flatMap((textVotes) =>
                            Object.entries(textVotes)
                                // A deleted text vote has no text left
                                .filter(([, textVote]) => !!textVote.text)
                                .map(
                                    ([voteId, textVote]) =>
                                        // Firestore boundary: a text vote has its timestamps
                                        ({
                                            voteId,
                                            talkId,
                                            status: VOTE_STATUS_ACTIVE,
                                            ...textVote,
                                        }) as ModerationTextVote
                                )
                        )
                )
            )
            .then((activeComments) => {
                return getDocs(
                    query(
                        collection(
                            fireStoreMainInstance,
                            'projects',
                            projectId,
                            'userVotes'
                        ),
                        where('status', '==', VOTE_STATUS_HIDDEN),
                        where('text', '>', '')
                    )
                )
                    .then((snapshot) => {
                        const hiddenComments = snapshot.docs.map(
                            (doc) =>
                                // Firestore boundary: Vote timestamps are read back as Timestamp
                                ({
                                    ...(doc.data() as Vote),
                                    voteId: doc.id,
                                }) as unknown as ModerationTextVote
                        )

                        dispatch({
                            type: GET_TEXT_VOTES_SUCCESS,
                            payload: groupBy(
                                [...activeComments, ...hiddenComments],
                                (comment) => comment.talkId
                            ),
                        })
                    })
                    .catch((err: unknown) => {
                        // biome-ignore lint/suspicious/noConsole: intentional log
                        console.error(err)
                        dispatch({
                            type: GET_TEXT_VOTES_ERROR,
                            payload: String(err),
                        })
                    })
            })
            .catch((err: unknown) => {
                // biome-ignore lint/suspicious/noConsole: intentional log
                console.error(err)
                dispatch({
                    type: GET_TEXT_VOTES_ERROR,
                    payload: String(err),
                })
            })
    }

export const hideVote =
    (vote: ModerationTextVote): AppThunk<Promise<void> | undefined> =>
    (dispatch, getState) => {
        const projectId = getSelectedProjectIdSelector(getState())

        if (!projectId) {
            return
        }

        return updateDoc(
            doc(
                fireStoreMainInstance,
                'projects',
                projectId,
                'userVotes',
                vote.voteId
            ),
            {
                status: VOTE_STATUS_HIDDEN,
                updatedAt: serverTimestamp(),
                hiddenAt: serverTimestamp(),
            }
        )
            .then(() => {
                dispatch({
                    type: HIDE_VOTE_SUCCESS,
                    payload: vote,
                })
            })
            .catch((error: unknown) => {
                dispatch(
                    addNotification({
                        type: 'error',
                        i18nkey: 'moderation.hideVoteFail',
                        message: String(error),
                    })
                )
            })
    }

export const unhideVote =
    (vote: ModerationTextVote): AppThunk<Promise<void> | undefined> =>
    (dispatch, getState) => {
        const projectId = getSelectedProjectIdSelector(getState())

        if (!projectId) {
            return
        }

        return updateDoc(
            doc(
                fireStoreMainInstance,
                'projects',
                projectId,
                'userVotes',
                vote.voteId
            ),
            {
                status: VOTE_STATUS_ACTIVE,
                updatedAt: serverTimestamp(),
                unhiddenAt: serverTimestamp(),
            }
        )
            .then(() => {
                dispatch({
                    type: UNHIDE_VOTE_SUCCESS,
                    payload: vote,
                })
            })
            .catch((error: unknown) => {
                dispatch(
                    addNotification({
                        type: 'error',
                        i18nkey: 'moderation.unhideVoteFail',
                        message: String(error),
                    })
                )
            })
    }
