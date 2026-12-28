import type { DatedVoteSummary } from '../../../../functions/src/helpers/voteSummary.ts'
import {
    getScaleResult,
    type ScaleResult,
    type ScaleSettings,
} from '../../../../functions/src/helpers/scaleVotes'
import {
    getTalksAsArraySelector,
    isTalkLoadedSelector,
} from '../../../core/talks/talksSelectors'
import { getAdminStateSelector } from '../../adminSelector'
import {
    getBooleanVoteItemsSelector,
    getCommentVoteItemSelector,
    getScaleVoteItemsSelector,
} from '../settings/votingForm/votingFormSelectors'
import { round1Decimals, twoDigits } from '../../../utils/numberUtils'
import { getSpeakersListSelector } from '../../../core/speakers/speakerSelectors'
import { DateTime } from 'luxon'
import { countTalkVotesAndComments } from '../talks/talkVoteCount'
import { getDateFromStartTime } from '../../../core/talks/talksUtils'
import { createAppSelector, type RootState } from '../../../store'
import type { AdminDashboardState } from './dashboardReducer'
import type { DashboardTalkVotes } from './dashboardActionTypes'
import type { Speaker, SpeakersMap, Talk, VoteItem } from '../../../core/models'

/** A talk with its vote and comment counts, as listed by the dashboard. */
export interface TalkWithVotes {
    talkId: string
    voteCount: number
    commentCount: number
    title: string
    trackTitle?: string
    /** `undefined` entries are speaker ids not found in the speakers list. */
    speakers: (Speaker | undefined)[]
    /** Day of the talk (yyyy-MM-dd, or TALK_NO_DATE), as the talk list files it. */
    date: string
}

/** The talks with votes on a scale of the voting form, the best first. */
export interface ScaleResults {
    /** The id of the vote item. */
    id: string
    name: string
    scale: ScaleSettings
    talks: (TalkWithVotes & { result: ScaleResult })[]
}

/** Number of votes created during one hour. */
export interface VotesByHour {
    date: DateTime
    /** YYYY-MM-DD */
    day: string
    hour: number
    voteCount: number
}

/** One point of the votes per hour chart (`x` is the 2 digits hour). */
export interface VoteTimelinePoint {
    x: string
    y: number
    dateTime: DateTime
}

/** Chart points of each day (YYYY-MM-DD), indexed by hour (0-23). */
export type VotesByDay = Record<string, VoteTimelinePoint[]>

const getDashboard = (state: RootState): AdminDashboardState =>
    getAdminStateSelector(state).adminDashboard
const getDashboardData = (state: RootState) => getDashboard(state).data
const getTalkVotes = (state: RootState) => getDashboardData(state).talkVotes
export const getVoteSummarySelector = (state: RootState) =>
    getDashboardData(state).voteSummary
export const isVoteSummaryLoadingSelector = (state: RootState) =>
    getDashboard(state).voteSummaryLoading
export const getVoteSummaryErrorSelector = (state: RootState) =>
    getDashboard(state).voteSummaryError

// MEMOIZED

export const getTalksWithVotesSelector = createAppSelector(
    getTalkVotes,
    getTalksAsArraySelector,
    isTalkLoadedSelector,
    getSpeakersListSelector,
    (
        talkVotes: Record<string, DashboardTalkVotes>,
        talkList: Talk[],
        isTalkLoaded: boolean,
        speakers: SpeakersMap
    ): TalkWithVotes[] => {
        if (Object.keys(talkList).length <= 0 || !isTalkLoaded) {
            return []
        }

        return talkList.reduce<TalkWithVotes[]>((acc, talk) => {
            const voteCounts = countTalkVotesAndComments(
                talkVotes[talk.id]?.votes
            )

            acc.push({
                talkId: talk.id,
                voteCount: voteCounts.votes,
                commentCount: voteCounts.comments,
                title: talk.title,
                trackTitle: talk.trackTitle,
                speakers:
                    talk.speakers && Object.keys(speakers).length > 0
                        ? talk.speakers.map(
                              (speakerId): Speaker | undefined =>
                                  speakers[speakerId]
                          )
                        : [],
                date: getDateFromStartTime(talk.startTime),
            })

            return acc
        }, [])
    }
)

export const getMostVotedTalkSelector = createAppSelector(
    getTalksWithVotesSelector,
    (talksWithVotes) =>
        talksWithVotes
            .filter((talk) => talk.voteCount > 0)
            .sort((a, b) => {
                if (a.voteCount < b.voteCount) {
                    return 1
                }
                if (a.voteCount > b.voteCount) {
                    return -1
                }
                return 0
            })
            .slice(0, 30)
)

export const getLeastVotedTalkSelector = createAppSelector(
    getTalksWithVotesSelector,
    (talksWithVotes) =>
        talksWithVotes
            .sort((a, b) => {
                if (a.voteCount < b.voteCount) {
                    return -1
                }
                if (a.voteCount > b.voteCount) {
                    return 1
                }
                return 0
            })
            .slice(0, 30)
)

export const getMostCommentedTalkSelector = createAppSelector(
    getTalksWithVotesSelector,
    (talksWithVotes) =>
        talksWithVotes
            .filter((talk) => talk.commentCount > 0)
            .sort((a, b) => {
                if (a.commentCount < b.commentCount) {
                    return 1
                }
                if (a.commentCount > b.commentCount) {
                    return -1
                }
                return 0
            })
            .slice(0, 30)
)

const getScore = (
    { average, middleShare }: ScaleResult,
    best: ScaleSettings['best']
): number => (best === 'middle' ? middleShare : average) ?? 0

export const getScaleResultsSelector = createAppSelector(
    getScaleVoteItemsSelector,
    getTalksWithVotesSelector,
    getTalkVotes,
    (voteItems, talks, talkVotes): ScaleResults[] =>
        voteItems.flatMap(({ id, name, scale }) =>
            scale
                ? {
                      id,
                      name: name ?? id,
                      scale,
                      talks: talks
                          .map((talk) => ({
                              ...talk,
                              result: getScaleResult(
                                  talkVotes[talk.talkId]?.votes[id],
                                  scale.labels.length
                              ),
                          }))
                          .filter(({ result }) => result.total > 0)
                          .sort(
                              (a, b) =>
                                  getScore(b.result, scale.best) -
                                      getScore(a.result, scale.best) ||
                                  b.result.total - a.result.total
                          ),
                  }
                : []
        )
)

export const getVotesByHourSelector = createAppSelector(
    getVoteSummarySelector,
    (voteSummary): VotesByHour[] => {
        const votesByHour = new Map<string, VotesByHour>()
        voteSummary?.summary.votesByQuarterHour.forEach(([time, voteCount]) => {
            const date = DateTime.fromMillis(time)
            const day = date.toISODate() ?? ''
            const key = `${day} ${date.hour}`
            const hour = votesByHour.get(key) ?? {
                date,
                day,
                hour: date.hour,
                voteCount: 0,
            }
            votesByHour.set(key, {
                ...hour,
                voteCount: hour.voteCount + voteCount,
            })
        })
        return [...votesByHour.values()]
    }
)

export const getVotesByDaySelector = createAppSelector(
    getVotesByHourSelector,
    (votesByHours): VotesByDay => {
        const hours = [
            0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
            19, 20, 21, 22, 23,
        ]
        return votesByHours.reduce<VotesByDay>((acc, hourVote) => {
            if (!acc[hourVote.day]) {
                acc[hourVote.day] = []
                // Add missing hours
                hours.forEach((hour) => {
                    acc[hourVote.day][hour] = {
                        x: twoDigits(hour),
                        y: 0,
                        dateTime: hourVote.date.set({ hour, minute: 0 }),
                    }
                })
            }
            acc[hourVote.day][hourVote.hour] = {
                x: twoDigits(hourVote.hour),
                y: hourVote.voteCount,
                dateTime: hourVote.date.set({ minute: 0 }),
            }

            return acc
        }, {})
    }
)

const countVotes = (
    voteSummary: DatedVoteSummary | null,
    ...voteItems: VoteItem[][]
): number =>
    [...new Set(voteItems.flat().map((item) => item.id))].reduce(
        (total, id) => total + (voteSummary?.summary.voteCountByItem[id] ?? 0),
        0
    )

export const getTotalVoterCountSelector = createAppSelector(
    getVoteSummarySelector,
    (voteSummary) => voteSummary?.summary.voterCount ?? 0
)

export const getTotalVoteCountSelector = createAppSelector(
    getVoteSummarySelector,
    getBooleanVoteItemsSelector,
    getScaleVoteItemsSelector,
    countVotes
)

export const getTotalCommentsSelector = createAppSelector(
    getVoteSummarySelector,
    getCommentVoteItemSelector,
    countVotes
)

export const getBooleanCountByUser = createAppSelector(
    getTotalVoteCountSelector,
    getTotalVoterCountSelector,
    (voteCount, voters) => {
        if (!voters) {
            return 0
        }
        return round1Decimals(voteCount / voters)
    }
)

export const getCommentCountByUser = createAppSelector(
    getTotalCommentsSelector,
    getTotalVoterCountSelector,
    (commentCount, voters) => {
        if (!voters) {
            return 0
        }
        return round1Decimals(commentCount / voters)
    }
)
