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
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import { VOTE_STATUS_ACTIVE, VOTE_STATUS_HIDDEN } from '../../../core/contants'
import { addNotification } from '../../notification/notifcationActions'
import type { AppThunk } from '../../../store'
import type { AggregatedTextVote, Vote } from '../../../core/models'
import { fetchProjectTalkVotes } from '../votes/talkVotes'
import type {
    ModerationTextVote,
    ModerationTextVotes,
} from './moderationActionTypes'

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
            .then((talkVotes) => {
                const talksWithComments: ModerationTextVotes = {}
                Object.entries(talkVotes).forEach(([talkId, talk]) => {
                    const comments = Object.values(talk)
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

                    if (comments.length > 0) {
                        talksWithComments[talkId] = comments
                    }
                })

                return talksWithComments
            })
            .then((talksWithActiveComments) => {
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
                        let vote: Vote
                        snapshot.forEach((doc) => {
                            vote = doc.data() as Vote
                            if (!talksWithActiveComments[vote.talkId]) {
                                talksWithActiveComments[vote.talkId] = []
                            }

                            // Firestore boundary: Vote timestamps are read back as Timestamp
                            talksWithActiveComments[vote.talkId].push({
                                voteId: doc.id,
                                ...vote,
                            } as unknown as ModerationTextVote)
                        })

                        dispatch({
                            type: GET_TEXT_VOTES_SUCCESS,
                            payload: talksWithActiveComments,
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
