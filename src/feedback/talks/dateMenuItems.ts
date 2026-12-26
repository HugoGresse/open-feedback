/** Dates always listed at each end of the menu. */
const BOUNDARY_COUNT = 2
/** Dates listed on each side of the selected one. */
const SIBLING_COUNT = 1

const range = (start: number, end: number) =>
    Array.from({ length: Math.max(end - start, 0) }, (_, i) => start + i)

/**
 * The dates to list in the menu, `null` in place of the ones left out: both
 * ends and around the selected date. The menu keeps the same length whatever
 * the date, and never leaves out a single one.
 */
export const getDateMenuItems = (
    dates: string[],
    selectedDate: string
): (string | null)[] => {
    const windowLength = 2 * SIBLING_COUNT + 1
    // Both ends, the window around the selected date, a gap on each side
    if (dates.length <= 2 * BOUNDARY_COUNT + windowLength + 2) {
        return dates
    }
    const firstStart = BOUNDARY_COUNT + 1
    const lastStart = dates.length - BOUNDARY_COUNT - 1 - windowLength
    const start = Math.min(
        Math.max(dates.indexOf(selectedDate) - SIBLING_COUNT, firstStart),
        lastStart
    )
    const end = start + windowLength

    return [
        ...dates.slice(0, BOUNDARY_COUNT),
        start > firstStart ? null : dates[BOUNDARY_COUNT],
        ...range(start, end).map((index) => dates[index]),
        end < dates.length - BOUNDARY_COUNT - 1
            ? null
            : dates[dates.length - BOUNDARY_COUNT - 1],
        ...dates.slice(-BOUNDARY_COUNT),
    ]
}
