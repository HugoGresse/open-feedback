// Shared with the admin dashboard (src/admin/project/dashboard), so it must not
// import anything from firebase.

const MAX_AGE_MS = 15 * 60 * 1000
/** Someone setting up an event expects to see the first test vote. */
const EMPTY_MAX_AGE_MS = 10 * 1000
const QUARTER_HOUR_MS = 15 * 60 * 1000
/** Voters choose the date they write: keeps the summary under 1 MiB. */
const MAX_QUARTER_HOURS = 20_000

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
export const isVoteSummaryFresh = (
    { summary, computedAt }: DatedVoteSummary,
    now: number
): boolean =>
    Math.abs(now - computedAt) <
    (summary.voterCount > 0 ? MAX_AGE_MS : EMPTY_MAX_AGE_MS)

/** Returns null for a summary that has to be computed again. */
export const parseVoteSummary = (json: unknown): VoteSummary | null => {
    try {
        const summary = JSON.parse(String(json))
        return typeof summary.voterCount === 'number' &&
            typeof summary.voteCountByItem === 'object' &&
            Array.isArray(summary.votesByQuarterHour)
            ? summary
            : null
    } catch {
        return null
    }
}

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
            votesByQuarterHour: [...countByQuarterHour]
                .sort(([, a], [, b]) => b - a)
                .slice(0, MAX_QUARTER_HOURS)
                .sort(([a], [b]) => a - b),
        }),
    }
}
