const E164 = /^\+[1-9]\d{6,14}$/

/**
 * The E.164 form of a phone number typed with its country code
 * ("+33 6 12 34 56 78", "0033 6-12-34-56-78", "+1 (650) 555-1234"), or null
 * when it is not one. Firebase phone sign-in only takes E.164 numbers.
 */
export const toE164 = (input: string): string | null => {
    // "+33 (0)6…": the bracketed trunk 0 is not dialled with a country code
    const compact = input
        .trim()
        .replace(/\(0\)/g, '')
        .replace(/[\s()./-]/g, '')
    const withPlus = compact.startsWith('00') ? `+${compact.slice(2)}` : compact
    return E164.test(withPlus) ? withPlus : null
}
