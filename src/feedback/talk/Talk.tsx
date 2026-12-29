import { type ReactNode, useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../store'
import {
    getSelectedTalkSelector,
    getTalkLoadErrorSelector,
    getSpeakersForSelectedTalkSelector,
} from './core/talkSelectors'
import { getTalk, setSelectedTalk } from './core/talkActions'
import { getSpeakers } from '../../core/speakers/speakerActions'
import { getVoteResult } from '../project/projectActions'
import { isSignedOutSelector } from '../auth/authSelectors'
import {
    getVotes,
    removeVote,
    removeVoteLoadError,
    removeVotePostError,
    updateVote,
    voteFor,
} from '../vote/voteActions'
import { voteOnScale } from '../vote/scaleVoteActions'

import {
    getProjectChipColorsSelector,
    getProjectVoteItemsOrderedSelector,
    getProjectVoteResultsSelector,
} from '../project/projectSelectors'
import {
    getActiveUserVotesByTalkAndVoteItemSelector,
    getErrorVotePostSelector,
    getErrorVotesLoadSelector,
    getUserVotesSettledSelector,
} from '../vote/voteSelectors'

import { Grid } from '../layout/Grid.tsx'
import { type OnScaleChange, type OnVoteChange, TalkVote } from './TalkVote.tsx'
import { Loader } from '../../baseComponents/ui/Loader.tsx'
import { Error } from '../../baseComponents/customComponent/Error.tsx'
import { Snackbar } from '../../baseComponents/customComponent/Snackbar.tsx'
import { VOTE_TYPE_BOOLEAN, VOTE_TYPE_TEXT } from '../../core/contants'
import { useTranslation } from 'react-i18next'
import { TalkHeader } from './TalkHeader.tsx'
import { getVoteResultSelectorSelector } from './core/getVoteResultSelectorSelector'
import {
    snapshotVotedOnTalkAtLoad,
    type VotedOnTalkAtLoad,
} from './core/voteResultsVisibility'
import { useQuery } from '../../utils/useQuery'
import { useParams } from 'wouter'
import styles from './Talk.module.css'

export const Talk = () => {
    const { talkId } = useParams()
    const { t } = useTranslation()
    const dispatch = useAppDispatch()
    const displayVotes = useQuery().get('displayVotes')

    // The talk page route always has a talkId
    const id = talkId!

    const talk = useAppSelector(getSelectedTalkSelector)
    const speakers = useAppSelector(getSpeakersForSelectedTalkSelector)
    const voteItems = useAppSelector(getProjectVoteItemsOrderedSelector)
    const userVotes = useAppSelector((state) =>
        getActiveUserVotesByTalkAndVoteItemSelector(state, talkId)
    )
    const userVotesSettled = useAppSelector(getUserVotesSettledSelector)
    const isSignedOut = useAppSelector(isSignedOutSelector)
    // Failing to load them shows an error page instead of the talk
    const voteResultsLoaded = useAppSelector(
        (state) => getProjectVoteResultsSelector(state)?.[id] !== undefined
    )

    // Whether the user had voted on the talk when it loaded: the votes cast
    // during this visit don't reveal the results hidden until the user votes.
    // Votes that failed to load count as not voted, even after a retry.
    const [votedAtLoad, setVotedAtLoad] = useState<VotedOnTalkAtLoad | null>(
        null
    )
    const nextVotedAtLoad = snapshotVotedOnTalkAtLoad(
        votedAtLoad,
        id,
        userVotesSettled,
        userVotes
    )
    if (nextVotedAtLoad !== votedAtLoad) {
        setVotedAtLoad(nextVotedAtLoad)
    }

    const voteResults = useAppSelector((state) =>
        getVoteResultSelectorSelector(
            state,
            displayVotes,
            nextVotedAtLoad?.voted ?? false
        )
    )
    const errorTalkLoad = useAppSelector(getTalkLoadErrorSelector)
    const errorVotePost = useAppSelector(getErrorVotePostSelector)
    const errorVotesLoad = useAppSelector(getErrorVotesLoadSelector)
    const chipColors = useAppSelector(getProjectChipColorsSelector)

    useEffect(() => {
        dispatch(getTalk(id))
        dispatch(setSelectedTalk(id))
        dispatch(getSpeakers())
        const unsubscribe = dispatch(getVoteResult(id))

        return () => {
            if (unsubscribe) {
                unsubscribe()
            }
        }
    }, [dispatch, id])

    const onRetryLoadVotesClick = () => {
        dispatch(removeVoteLoadError())
        dispatch(getVotes())
    }

    const closeErrorVotePostClick = () => {
        dispatch(removeVotePostError())
    }

    const closeErrorVoteLoadClick = () => {
        dispatch(removeVoteLoadError())
    }

    if (errorTalkLoad) {
        return (
            <Error
                error="Unable to load the talk/speakers/vote options"
                errorDetail={errorTalkLoad}
            />
        )
    }

    if (!talk || !speakers || !voteItems) {
        return <Loader />
    }

    const onVoteItemChange: OnVoteChange = (voteItem, data, vote) => {
        if (vote) {
            switch (voteItem.type) {
                case VOTE_TYPE_TEXT:
                    if (data && data.length > 0) {
                        dispatch(updateVote(vote, data, t))
                    } else {
                        dispatch(removeVote(vote, t))
                    }
                    break
                default:
                case VOTE_TYPE_BOOLEAN:
                    dispatch(removeVote(vote, t))
                    break
            }
        } else {
            dispatch(voteFor(talk.id, voteItem, data, t))
        }
    }

    const onScaleChange: OnScaleChange = (voteItem, value) => {
        dispatch(voteOnScale(talk.id, voteItem, value, t))
    }

    let snackBarError: ReactNode = null
    if (errorVotePost) {
        snackBarError = (
            <Snackbar
                text={errorVotePost}
                closeCallback={closeErrorVotePostClick}
            />
        )
    }

    if (errorVotesLoad) {
        snackBarError = (
            <Snackbar
                text={
                    'Unable to load the vote results, reason: ' + errorVotesLoad
                }
                actionText="Retry"
                actionCallback={onRetryLoadVotesClick}
                closeCallback={closeErrorVoteLoadClick}
            />
        )
    }
    return (
        <div>
            <TalkHeader talk={talk} speakers={speakers} />
            {/* Busy until the user votes and the vote results load: the
                selected vote items, whether a vote updates the user's own and
                the counts are not known yet. No user votes are to come once
                signed out. */}
            <Grid
                className={styles.voteItems}
                aria-busy={
                    (!userVotesSettled && !isSignedOut) || !voteResultsLoaded
                }
                data-testid="VoteItems"
            >
                {voteItems.map((voteItem) => (
                    <TalkVote
                        // Nothing typed or chosen stays when the talk changes
                        key={`${id} ${voteItem.id}`}
                        voteItem={voteItem}
                        userVotes={userVotes[voteItem.id]}
                        voteResult={voteResults[voteItem.id]}
                        chipColors={chipColors}
                        onVoteChange={onVoteItemChange}
                        onScaleChange={onScaleChange}
                    />
                ))}
            </Grid>
            {snackBarError}
        </div>
    )
}
