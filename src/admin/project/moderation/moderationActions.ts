import {
    GET_TEXT_VOTES_ERROR,
    GET_TEXT_VOTES_SUCCESS,
    HIDE_VOTE_SUCCESS,
    UNHIDE_VOTE_SUCCESS,
    VOTE_DELETED_BY_AUTHOR,
    VOTE_EDITED_BY_AUTHOR,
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
import { type CommentModeration, isCommentShown } from './isCommentShown'
import type {
    ModerationResultAction,
    ModerationTextVote,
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

interface ModerationDecision {
    fields: Record<string, unknown>
    success: typeof HIDE_VOTE_SUCCESS | typeof UNHIDE_VOTE_SUCCESS
    failI18nKey: string
}

interface ModerationResult {
    type: ModerationResultAction['type']
    /** The listed comment, as its author last wrote it. */
    vote: ModerationTextVote
}

/**
 * Saves the decision of the organizers on a comment, from its current state:
 * its author may have changed it since the page was loaded.
 *
 * - A deletion is final.
 * - A text that the organizers have not read is not shown to the voters.
 */
const saveModeration = async (
    projectId: string,
    listedVote: ModerationTextVote,
    { fields, success }: ModerationDecision
): Promise<ModerationResult> => {
    const voteRef = doc(
        fireStoreMainInstance,
        'projects',
        projectId,
        'userVotes',
        listedVote.voteId
    )
    const save = () =>
        runTransaction(
            fireStoreMainInstance,
            async (transaction): Promise<ModerationResult> => {
                // Firestore boundary: Vote timestamps are read back as Timestamp
                const stored = (await transaction.get(voteRef)).data() as
                    | (Pick<ModerationTextVote, 'text' | 'updatedAt'> &
                          CommentModeration)
                    | undefined
                const vote = {
                    ...listedVote,
                    text: stored?.text,
                    updatedAt: stored?.updatedAt ?? listedVote.updatedAt,
                }
                const updatedAt = serverTimestamp()
                if (stored?.status === VOTE_STATUS_DELETED) {
                    // Written all the same: the functions then remove the comment
                    // from the results again, in case they failed to the first time
                    transaction.update(voteRef, { updatedAt })
                    return { type: VOTE_DELETED_BY_AUTHOR, vote }
                }
                if (
                    stored &&
                    success === UNHIDE_VOTE_SUCCESS &&
                    stored.text !== listedVote.text &&
                    // Else another organizer showed it: nothing more is published
                    !isCommentShown(stored)
                ) {
                    return { type: VOTE_EDITED_BY_AUTHOR, vote }
                }
                transaction.update(voteRef, { ...fields, updatedAt })
                return { type: success, vote }
            }
        )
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

/** Why a decision was not saved, for the organizers. */
const refusalI18nKeys: Partial<Record<ModerationResult['type'], string>> = {
    [VOTE_DELETED_BY_AUTHOR]: 'moderation.deletedByAuthor',
    [VOTE_EDITED_BY_AUTHOR]: 'moderation.editedByAuthor',
}

const moderateVote =
    (
        listedVote: ModerationTextVote,
        decision: ModerationDecision
    ): AppThunk<Promise<void> | undefined> =>
    (dispatch, getState) => {
        const projectId = getSelectedProjectIdSelector(getState())

        if (!projectId) {
            return
        }

        return saveModeration(projectId, listedVote, decision)
            .then(({ type, vote }) => {
                dispatch({ type, payload: vote })
                const i18nkey = refusalI18nKeys[type]
                if (i18nkey) {
                    dispatch(addNotification({ type: 'error', i18nkey }))
                }
            })
            .catch((error: unknown) => {
                dispatch(
                    addNotification({
                        type: 'error',
                        i18nkey: decision.failI18nKey,
                        message: String(error),
                    })
                )
            })
    }

export const hideVote = (vote: ModerationTextVote) =>
    moderateVote(vote, {
        fields: { status: VOTE_STATUS_HIDDEN, hiddenAt: serverTimestamp() },
        success: HIDE_VOTE_SUCCESS,
        failI18nKey: 'moderation.hideVoteFail',
    })

export const unhideVote = (vote: ModerationTextVote) =>
    moderateVote(vote, {
        fields: { status: VOTE_STATUS_ACTIVE, unhiddenAt: serverTimestamp() },
        success: UNHIDE_VOTE_SUCCESS,
        failI18nKey: 'moderation.unhideVoteFail',
    })
