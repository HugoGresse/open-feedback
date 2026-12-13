import type { ReactNode } from 'react'
import { Redirect, useLocation } from 'wouter'

/**
 * This allows users to skip the last "/" for example "/admin" will be redirected to "/admin/"
 * From https://stackoverflow.com/a/77391833/1377145
 */
export const EnforceTrailingSlash = ({ children }: { children: ReactNode }) => {
    // Re-renders on navigation; the redirect keeps the raw (encoded) path
    const [pathname] = useLocation()
    if (!pathname.endsWith('/')) {
        const { pathname: rawPathname, search, hash } = window.location
        return (
            <Redirect
                key={rawPathname}
                to={`${rawPathname}/${search}${hash}`}
                replace
            />
        )
    }
    return children
}
