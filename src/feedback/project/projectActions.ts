import {
    type DocumentReference,
    type DocumentSnapshot,
    doc,
    type FirestoreError,
    getDoc,
    onSnapshot,
} from 'firebase/firestore'
import {
    GET_PROJECT_ERROR,
    GET_PROJECT_SUCCESS,
    GET_PROJECT_VOTE_RESULT_ERROR,
    GET_PROJECT_VOTE_RESULT_SUCCESS,
    type ProjectAction,
    SET_SELECTED_DATE,
} from './projectActionTypes'
import {
    fireStoreMainInstance,
    getPublicReadsFirestore,
} from '../../firebase.ts'
import { getProjectSelector, isLiveUserVotesSelector } from './projectSelectors'
import {
    initProjectApi,
    PROJECT_TYPE_OPENFEEDBACK,
    setProjectApi,
} from '../../core/setupType/projectApi'
import { OpenfeedbackApi } from '../../core/setupType/openfeedback/OpefeedbackApi'
import type {
    AggregatedTalkVotes,
    AggregatedTextVotes,
    Project,
    VoteItem,
} from '../../core/models'
import type { AppDispatch, AppThunk } from '../../store'

const voteResultDoc = (projectId: string, talkId: string) =>
    doc(
        getPublicReadsFirestore(),
        'projects',
        projectId,
        'sessionVotes',
        talkId
    )

// The vote results of the talk of a talk page, read alongside the project
let prefetchedVoteResult: {
    projectId: string
    talkId: string
    read: Promise<DocumentSnapshot>
} | null = null

const takePrefetchedVoteResult = (projectId: string, talkId: string) => {
    const prefetched = prefetchedVoteResult
    prefetchedVoteResult = null
    return prefetched?.projectId === projectId && prefetched.talkId === talkId
        ? prefetched.read
        : null
}

/** Where the feedback app is opened: a talk page has a talkId. */
export interface VoterPage {
    talkId?: string
}

// The load of a voter page in progress. React StrictMode runs the effect of
// AppLayout twice in development: both share one load, so that the API
// installed is the one whose prefetched reads the page takes.
let voterPageLoad: { key: string; promise: Promise<void> } | null = null

/**
 * Loads the project. On a voter page, also what the page shows first: the
 * talks, or the talk of a talk page, its vote results, and the speakers.
 * Most projects keep their talks and speakers in Firestore (openfeedbackv1),
 * so they are read alongside the project instead of after it, on the
 * Firestore instance without Auth; a project of another setupType reads them
 * from its own source, the Firestore reads (empty collections, one read
 * each) going unused.
 *
 * The admin dashboard loads the project too (no voterPage): its project API
 * writes, so it stays on the signed-in instance, without prefetching.
 */
export const getProject =
    (projectId: string, voterPage?: VoterPage): AppThunk<Promise<void>> =>
    (dispatch) => {
        if (!voterPage) {
            return readProject(
                dispatch,
                projectId,
                doc(fireStoreMainInstance, 'projects', projectId),
                (project) => initProjectApi(project.setupType, project)
            )
        }
        const { talkId } = voterPage
        const key = `${projectId}/${talkId ?? ''}`
        if (voterPageLoad?.key === key) {
            return voterPageLoad.promise
        }

        const firestore = getPublicReadsFirestore()
        const openfeedbackApi = new OpenfeedbackApi(projectId, firestore)
        openfeedbackApi.prefetch({ talkId })
        if (talkId) {
            const read = getDoc(voteResultDoc(projectId, talkId))
            // getVoteResult reports the errors
            read.catch(() => {})
            prefetchedVoteResult = { projectId, talkId, read }
        }
        const promise = readProject(
            dispatch,
            projectId,
            doc(firestore, 'projects', projectId),
            (project) => {
                if (project.setupType === PROJECT_TYPE_OPENFEEDBACK) {
                    setProjectApi(openfeedbackApi)
                } else {
                    initProjectApi(project.setupType, project)
                }
            }
        ).finally(() => {
            if (voterPageLoad?.promise === promise) {
                voterPageLoad = null
            }
        })
        voterPageLoad = { key, promise }
        return promise
    }

const readProject = (
    dispatch: AppDispatch,
    projectId: string,
    projectRef: DocumentReference,
    initApi: (project: Project) => void
): Promise<void> =>
    getDoc(projectRef)
        .then((projectSnapshot) => {
            if (projectSnapshot.exists()) {
                // Firestore boundary: the document is a project.
                const project = projectSnapshot.data() as Project
                project.id = projectId
                project.voteItems = getVoteLabelInClosestLanguage(
                    project.voteItems,
                    navigator.language ||
                        // Legacy IE property, missing from the DOM typings.
                        (navigator as Navigator & { userLanguage?: string })
                            .userLanguage
                )

                initApi(project)

                dispatch({
                    type: GET_PROJECT_SUCCESS,
                    payload: project,
                })
            } else {
                dispatch({
                    type: GET_PROJECT_ERROR,
                    payload:
                        'Unknown project id, probably some copy-past issue?',
                })
            }
        })
        .catch((err: Error) => {
            dispatch({
                type: GET_PROJECT_ERROR,
                payload: err.toString(),
            })
        })

export const setSelectedDate = (date: string): ProjectAction => ({
    type: SET_SELECTED_DATE,
    payload: {
        date: date,
    },
})

/**
 * Load the aggregated votes of the talk. When the project uses live votes,
 * the returned function unsubscribes from the updates.
 */
export const getVoteResult =
    (talkId: string): AppThunk<(() => void) | undefined> =>
    (dispatch, getState) => {
        const onNewVotes = (snapshot: DocumentSnapshot) => {
            // Firestore boundary: sessionVotes/{talkId} holds the aggregated votes.
            const inputVotes = snapshot.data() as
                | AggregatedTalkVotes
                | undefined

            // Add the vote id inside the actual vote to be re-used on other parts
            const votesWithIds = inputVotes
                ? Object.keys(inputVotes).reduce<AggregatedTalkVotes>(
                      (acc, key) => {
                          const value = inputVotes[key]
                          // A boolean vote item counter has no keys either
                          if (
                              typeof value === 'number' ||
                              Object.keys(value).length === 0
                          ) {
                              acc[key] = value
                          } else {
                              acc[key] = {
                                  ...Object.keys(
                                      value
                                  ).reduce<AggregatedTextVotes>(
                                      (acc2, key2) => {
                                          acc2[key2] = {
                                              ...value[key2],
                                              id: key2,
                                          }
                                          return acc2
                                      },
                                      {}
                                  ),
                              }
                          }
                          return acc
                      },
                      {}
                  )
                : {}

            const talk = {
                id: snapshot.id,
                ...votesWithIds,
            }

            dispatch({
                type: GET_PROJECT_VOTE_RESULT_SUCCESS,
                payload: talk,
            })
        }

        const onError = (error: FirestoreError) => {
            dispatch({
                type: GET_PROJECT_VOTE_RESULT_ERROR,
                payload: error,
            })
        }

        // The votes are only loaded once the project is.
        const projectId = getProjectSelector(getState())!.id
        const voteResult = voteResultDoc(projectId, talkId)
        const prefetched = takePrefetchedVoteResult(projectId, talkId)

        if (isLiveUserVotesSelector(getState())) {
            // The prefetched results show until the first live ones, which
            // are as recent or more
            let hasLiveVotes = false
            prefetched
                ?.then((snapshot) => {
                    if (!hasLiveVotes) {
                        onNewVotes(snapshot)
                    }
                })
                .catch(() => {})
            const unsubscribe = onSnapshot(
                voteResult,
                (snapshot) => {
                    hasLiveVotes = true
                    onNewVotes(snapshot)
                },
                onError
            )
            return () => {
                hasLiveVotes = true
                unsubscribe()
            }
        } else {
            ;(prefetched?.catch(() => getDoc(voteResult)) ?? getDoc(voteResult))
                .then(onNewVotes)
                .catch(onError)
        }
    }

const getVoteLabelInClosestLanguage = (
    voteItems: VoteItem[] | undefined,
    navigatorLang: string | undefined
): VoteItem[] => {
    if (!voteItems) {
        return []
    }
    if (!navigatorLang || voteItems.length === 0) {
        return voteItems
    }

    const firstPick = navigatorLang
    const secondPick = navigatorLang.split('-')[0]

    return voteItems.map((item) => {
        // languages is an object: the former `languages.length === 0` check
        // was always false.
        const languages = item.languages
        if (!languages) {
            return item
        }

        if (languages[firstPick]) {
            return {
                ...item,
                name: languages[firstPick],
            }
        }

        const matchingSecondPicks = Object.keys(languages).filter((lang) => {
            const language = lang.split('-')[0]
            return language && language === secondPick
        })

        if (
            matchingSecondPicks.length > 0 &&
            languages[matchingSecondPicks[0]]
        ) {
            return {
                ...item,
                name: languages[matchingSecondPicks[0]],
            }
        }

        return {
            ...item,
            name: item.name || '',
        }
    })
}
