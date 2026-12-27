import { createAppSelector, type RootState } from '../../store'
import { getSelectedTalkIdSelector } from '../talk/core/talkSelectors'
import { VOTE_STATUS_ACTIVE, VOTE_STATUS_HIDDEN } from '../../core/contants'
import type { Vote } from '../../core/models'

/** User votes keyed by vote item id. */
export type VotesByVoteItem = Record<string, Vote[]>

const getVotes = (state: RootState) => state.votes

/** A vote hidden by the moderation still counts for its user, not a removed one. */
const isActiveOrHidden = (vote: Vote): boolean =>
    vote.status === VOTE_STATUS_ACTIVE || vote.status === VOTE_STATUS_HIDDEN

export const getCurrentUserVotesSelector = (state: RootState) =>
    getVotes(state).currentUserVotes

export const getUserVotesSettledSelector = (state: RootState) =>
    getVotes(state).userVotesSettled

export const getErrorVotePostSelector = (state: RootState) =>
    getVotes(state).errorVotePost

export const getErrorVotesLoadSelector = (state: RootState) =>
    getVotes(state).errorVotesLoad

//  MEMOIZED SELECTORS HERE

/** With the removed votes: findReusableVote re-uses the document of some. */
export const getUserVotesByTalkAndVoteItemSelector = createAppSelector(
    getCurrentUserVotesSelector,
    getSelectedTalkIdSelector,
    (votes, talkId) => {
        const result: VotesByVoteItem = {}
        Object.values(votes)
            .filter((vote) => vote.talkId === talkId)
            .forEach((vote) => {
                if (!result[vote.voteItemId]) {
                    result[vote.voteItemId] = []
                }
                result[vote.voteItemId].push(vote)
            })
        return result
    }
)

export const getActiveUserVotesByTalkAndVoteItemSelector = createAppSelector(
    getCurrentUserVotesSelector,
    (_state: RootState, talkId: string | undefined) => talkId,
    (votes, talkId) => {
        const result: VotesByVoteItem = {}
        Object.values(votes)
            .filter((vote) => vote.talkId === talkId && isActiveOrHidden(vote))
            .forEach((vote) => {
                // VOTE_TYPE_TEXT_PLUS may have many vote on one voteItemId, need to manage that
                if (!result[vote.voteItemId]) {
                    result[vote.voteItemId] = []
                }
                result[vote.voteItemId].push(vote)
            })
        return result
    }
)

/** The talks the user voted on: a vote of each, without the removed ones. */
export const getVotesByTalkSelector = createAppSelector(
    getCurrentUserVotesSelector,
    (votes) => {
        const result: Record<string, Vote> = {}
        Object.values(votes)
            .filter(isActiveOrHidden)
            .forEach((vote) => {
                result[vote.talkId] = vote
            })
        return result
    }
)
