import { useSearch } from 'wouter'

export const useQuery = () => {
    // Re-renders when the query changes. Parsed from the raw query: wouter's
    // is already decoded, and URLSearchParams would decode `%25` twice.
    useSearch()
    return new URLSearchParams(window.location.search)
}
