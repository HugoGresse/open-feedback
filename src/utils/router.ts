import { type AroundNavHandler, useLocation } from 'wouter'
import { useBrowserLocation } from 'wouter/use-browser-location'

/** Navigates to an absolute path, `{ replace: true }` to replace the entry. */
export type NavigateFunction = ReturnType<typeof useLocation>[1]

export const useNavigate = (): NavigateFunction => useLocation()[1]

const decodeSegment = (segment: string) => {
    try {
        // `%` and `/` escaped again: wouter runs decodeURI on the path after
        // this, which turns `%25` back into `%` and leaves `%2F` as is
        return decodeURIComponent(segment)
            .replaceAll('%', '%25')
            .replaceAll('/', '%2F')
    } catch {
        // Malformed escape, kept as typed
        return segment
    }
}

/**
 * The path with each segment decoded the way react-router decoded params,
 * reserved characters included (`talk%3A1` → `talk:1`), once wouter's own
 * decodeURI has run. An encoded `/` stays `%2F`.
 */
export const decodePath = (pathname: string) =>
    pathname.split('/').map(decodeSegment).join('/')

/** The browser location, its path decoded with decodePath. */
export const useDecodedBrowserLocation: typeof useBrowserLocation = (
    options
) => {
    const [pathname, navigate] = useBrowserLocation(options)
    return [decodePath(pathname), navigate]
}

/** Whether `to` is the page the browser is on, path, query and hash alike. */
export const isCurrentLocation = (to: string, current: Location) => {
    const target = new URL(to, current.href)
    return (
        target.pathname === current.pathname &&
        target.search === current.search &&
        target.hash === current.hash
    )
}

/**
 * Replaces the history entry when navigating to the page already open, as
 * react-router's links (and a plain <a>) did: clicking the selected date or
 * side bar entry again adds no entry for Back to go through.
 */
export const replaceWhenSameLocation: AroundNavHandler = (
    navigate,
    to,
    options
) =>
    navigate(
        to,
        options?.replace === undefined && isCurrentLocation(to, window.location)
            ? { ...options, replace: true }
            : options
    )

/**
 * Whether a link to `to` is the current page or one of its sub pages, the case
 * and a trailing slash ignored: `/a/b/` is active on `/a/b` and `/a/b/c`.
 */
export const isActivePath = (pathname: string, to: string) => {
    const location = pathname.toLowerCase()
    const target = to.toLowerCase()
    if (location === target) return true
    const base =
        target !== '/' && target.endsWith('/') ? target.slice(0, -1) : target
    return (
        location === base ||
        (location.startsWith(base) && location.charAt(base.length) === '/')
    )
}
