/** something@something.something, without spaces: Firebase checks the rest */
export const isEmailAddress = (input: string): boolean =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)
