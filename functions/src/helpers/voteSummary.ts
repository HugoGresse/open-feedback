// Shared with the admin dashboard (src/admin/project/dashboard), so it must not
// import anything from firebase.

export const VOTE_SUMMARY_MAX_AGE_MS = 15 * 60 * 1000
const QUARTER_HOUR_MS = 15 * 60 * 1000

export interface VoteSummary {
    voterCount: number
    voteCountByItem: Record<string, number>
    /**
     * [start of the quarter hour in epoch ms, number of votes], in time order.
     * Quarter hours, because the browser groups them into its local hours and
     * some time zones are 30 or 45 minutes off UTC.
     */
    votesByQuarterHour: [number, number][]
}

export interface DatedVoteSummary {
    summary: VoteSummary
    /** Epoch ms: every vote saved before is in the summary. */
    computedAt: number
}

export interface VoteToSummarize {
    status?: string
    userId: string
    voteItemId: string
    createdAtMs: number | null
}

/** The clock may differ from the one that dated the summary. */
export const isVoteSummaryFresh = (computedAt: number, now: number): boolean =>
    Math.abs(now - computedAt) < VOTE_SUMMARY_MAX_AGE_MS

/**
 * Only the votes of the given vote items are counted per item: voters choose
 * the `voteItemId` they write, which must not make the summary grow.
 */
export const createVoteTally = (voteItemIds: string[]) => {
    const voters = new Set<string>()
    const countByItem = new Map(voteItemIds.map((id) => [id, 0]))
    const countByQuarterHour = new Map<number, number>()

    return {
        add: ({ status, userId, voteItemId, createdAtMs }: VoteToSummarize) => {
            if (status !== 'active') {
                return
            }
            voters.add(userId)
            const itemCount = countByItem.get(voteItemId)
            if (itemCount !== undefined) {
                countByItem.set(voteItemId, itemCount + 1)
            }
            if (createdAtMs !== null) {
                const quarterHour =
                    Math.floor(createdAtMs / QUARTER_HOUR_MS) * QUARTER_HOUR_MS
                countByQuarterHour.set(
                    quarterHour,
                    (countByQuarterHour.get(quarterHour) ?? 0) + 1
                )
            }
        },
        toSummary: (): VoteSummary => ({
            voterCount: voters.size,
            voteCountByItem: Object.fromEntries(countByItem),
            votesByQuarterHour: [...countByQuarterHour].sort(
                ([a], [b]) => a - b
            ),
        }),
    }
}
