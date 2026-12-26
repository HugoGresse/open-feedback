import type { DatedVoteSummary } from '../../../../functions/src/helpers/voteSummary.ts'
import type { AggregatedTalkVotes } from '../../../core/models'

export const GET_TALK_VOTES_SUCCESS = 'admin/dashboard/getTalkVotes/success'
export const GET_TALK_VOTES_ERROR = 'admin/dashboard/getTalkVotes/error'
export const CLEAR_TALK_VOTES = 'admin/dashboard/clearTalkVotes'
export const GET_VOTE_SUMMARY_START = 'admin/dashboard/getVoteSummary/start'
export const GET_STORED_VOTE_SUMMARY_SUCCESS =
    'admin/dashboard/getStoredVoteSummary/success'
export const GET_VOTE_SUMMARY_SUCCESS = 'admin/dashboard/getVoteSummary/success'
export const GET_VOTE_SUMMARY_ERROR = 'admin/dashboard/getVoteSummary/error'

/** A `sessionVotes/{talkId}` document as loaded by the dashboard. */
export interface DashboardTalkVotes {
    id: string
    votes: AggregatedTalkVotes
}

export type DashboardAction =
    | {
          type: typeof GET_TALK_VOTES_SUCCESS
          payload: Record<string, DashboardTalkVotes>
      }
    | { type: typeof GET_TALK_VOTES_ERROR; payload: string }
    | { type: typeof CLEAR_TALK_VOTES }
    | { type: typeof GET_VOTE_SUMMARY_START }
    | {
          type: typeof GET_STORED_VOTE_SUMMARY_SUCCESS
          payload: DatedVoteSummary | null
      }
    | { type: typeof GET_VOTE_SUMMARY_SUCCESS; payload: DatedVoteSummary }
    | { type: typeof GET_VOTE_SUMMARY_ERROR; payload: string }
