/**
 * Stands in for `re2js` in the bundle (alias in vite.config.ts).
 *
 * Firestore 13 imports re2js (~46 kB gzip) only to evaluate the regex and
 * LIKE expressions of Firestore Pipelines on the client. This app runs no
 * pipeline queries, so the library is never called. Should a pipeline ever
 * use these expressions, compiling throws: Firestore evaluates the
 * expression to an error. The browser's RegExp is no substitute, its syntax
 * and its backtracking differ from RE2's.
 */
const notBundled =
    're2js is not bundled (src/utils/firebase/re2jsStub.ts): Firestore Pipelines regex and LIKE expressions cannot be evaluated in the app'

export const RE2JS = {
    compile: (pattern: string): never => {
        // biome-ignore lint/suspicious/noConsole: Firestore only logs a warning without the cause
        console.error(notBundled, pattern)
        throw new Error(notBundled)
    },
}
