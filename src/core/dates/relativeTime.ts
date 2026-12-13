const UNITS = ['year', 'month', 'day', 'hour', 'minute', 'second'] as const
type Unit = (typeof UNITS)[number]

const MILLISECONDS = { hour: 3_600_000, minute: 60_000, second: 1_000 }

/** `date` plus whole months, on the viewer's clock, clamped to the month end (Jan 31 + 1 → Feb 28). */
const addMonths = (date: Date, months: number) => {
    const result = new Date(date)
    result.setDate(1)
    result.setMonth(result.getMonth() + months)
    const lastDay = new Date(
        result.getFullYear(),
        result.getMonth() + 1,
        0
    ).getDate()
    result.setDate(Math.min(date.getDate(), lastDay))
    return result
}

/** `date` plus whole calendar days on the viewer's clock (23 or 25 hours across a DST change). */
const addDays = (date: Date, days: number) => {
    const result = new Date(date)
    result.setDate(result.getDate() + days)
    return result
}

/**
 * Whole units from `from` to the later `to`, counted forward from `from` on
 * the viewer's calendar, as luxon's diff does.
 */
const diff = (from: Date, to: Date, unit: Unit) => {
    if (unit === 'year' || unit === 'month') {
        let months =
            (to.getFullYear() - from.getFullYear()) * 12 +
            (to.getMonth() - from.getMonth())
        if (addMonths(from, months) > to) months--
        return unit === 'year' ? Math.trunc(months / 12) : months
    }
    if (unit === 'day') {
        let days = Math.round(
            (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
                Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
                86_400_000
        )
        if (addDays(from, days) > to) days--
        return days
    }
    return Math.trunc((to.getTime() - from.getTime()) / MILLISECONDS[unit])
}

/**
 * "5 minutes ago", "in 2 days": the largest whole unit between `date` and
 * `now`, in the locale (default: the browser's), like luxon's toRelative.
 */
export const formatRelativeTime = (
    date: Date,
    now: Date = new Date(),
    locale?: string
) => {
    const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'always' })
    const isPast = date < now
    const [from, to] = isPast ? [date, now] : [now, date]
    const sign = isPast ? -1 : 1
    for (const unit of UNITS) {
        const count = diff(from, to, unit)
        if (count >= 1) return formatter.format(sign * count, unit)
    }
    return formatter.format(sign * diff(from, to, 'second'), 'second')
}
