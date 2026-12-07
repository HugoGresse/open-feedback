/**
 * Text of a count cell: empty while loading (undefined), '•' if the count
 * failed (null), else the localized number.
 */
export const formatCount = (count: number | null | undefined): string => {
    if (count === undefined) {
        return ''
    }
    if (count === null) {
        return '•'
    }
    return count.toLocaleString()
}
