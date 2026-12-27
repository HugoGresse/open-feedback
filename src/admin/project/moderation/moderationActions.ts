import {
    GET_TEXT_VOTES_ERROR,
    GET_TEXT_VOTES_SUCCESS,
    HIDE_VOTE_SUCCESS,
    UNHIDE_VOTE_SUCCESS,
    VOTE_DELETED_BY_AUTHOR,
} from './moderationActionTypes'
import { authProvider, fireStoreMainInstance } from '../../../firebase.ts'
import {
    collection,
    doc,
    type FirestoreError,
    getDocs,
    query,
    runTransaction,
    serverTimestamp,
    where,
} from 'firebase/firestore'
import { groupBy } from 'es-toolkit'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import {
    VOTE_STATUS_ACTIVE,
    VOTE_STATUS_DELETED,
    VOTE_STATUS_HIDDEN,
} from '../../../core/contants'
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

/**
 * Saves the decision of the organizers on a comment, unless its author deleted
 * it since the page was loaded: a deletion is final.
 *
 * @returns whether it was saved
 */
const saveModeration = async (
    projectId: string,
    voteId: string,
    decision: Record<string, unknown>
): Promise<boolean> => {
    const voteRef = doc(
        fireStoreMainInstance,
        'projects',
        projectId,
        'userVotes',
        voteId
    )
    const save = () =>
        runTransaction(fireStoreMainInstance, async (transaction) => {
            const vote = await transaction.get(voteRef)
            const isDeleted = vote.data()?.status === VOTE_STATUS_DELETED
            // Written even when deleted: the functions then remove the comment
            // from the results again, in case they failed to the first time
            transaction.update(voteRef, {
                ...(isDeleted ? {} : decision),
                updatedAt: serverTimestamp(),
            })
            return !isDeleted
        })
    // A transaction never ends when the session can't be refreshed: fail here
    await authProvider.currentUser?.getIdToken()
    return save().catch((error: FirestoreError) => {
        // Deleted between the read and the write: the rules refuse the write
        // before the transaction runs again. Read it once more.
        if (error.code === 'permission-denied') {
            return save()
        }
        throw error
    })
}

const moderateVote =
    (
        vote: ModerationTextVote,
        decision: Record<string, unknown>,
        successType: typeof HIDE_VOTE_SUCCESS | typeof UNHIDE_VOTE_SUCCESS,
        failI18nKey: string
    ): AppThunk<Promise<void> | undefined> =>
    (dispatch, getState) => {
        const projectId = getSelectedProjectIdSelector(getState())

        if (!projectId) {
            return
        }

        return saveModeration(projectId, vote.voteId, decision)
            .then((isSaved) => {
                if (isSaved) {
                    dispatch({ type: successType, payload: vote })
                    return
                }
                dispatch({ type: VOTE_DELETED_BY_AUTHOR, payload: vote })
                dispatch(
                    addNotification({
                        type: 'error',
                        i18nkey: 'moderation.deletedByAuthor',
                    })
                )
            })
            .catch((error: unknown) => {
                dispatch(
                    addNotification({
                        type: 'error',
                        i18nkey: failI18nKey,
                        message: String(error),
                    })
                )
            })
    }

export const hideVote = (vote: ModerationTextVote) =>
    moderateVote(
        vote,
        { status: VOTE_STATUS_HIDDEN, hiddenAt: serverTimestamp() },
        HIDE_VOTE_SUCCESS,
        'moderation.hideVoteFail'
    )

export const unhideVote = (vote: ModerationTextVote) =>
    moderateVote(
        vote,
        { status: VOTE_STATUS_ACTIVE, unhiddenAt: serverTimestamp() },
        UNHIDE_VOTE_SUCCESS,
        'moderation.unhideVoteFail'
    )
