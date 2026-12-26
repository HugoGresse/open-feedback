import { useSyncExternalStore } from 'react'
import { useQuery } from '../utils/useQuery'

export type ColorScheme = 'light' | 'dark'

const darkModeQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

const subscribe = (onChange: () => void) => {
    const query = darkModeQuery()
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
}

/** The scheme of the device, or the one of `?forceColorScheme=`. */
export const useColorScheme = (): ColorScheme => {
    const forced = useQuery().get('forceColorScheme')
    const prefersDark = useSyncExternalStore(
        subscribe,
        () => darkModeQuery().matches
    )
    if (forced === 'light' || forced === 'dark') {
        return forced
    }
    return prefersDark ? 'dark' : 'light'
}
