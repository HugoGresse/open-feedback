// The service account key is gitignored (downloaded from the Firebase
// console). Typed here so the scripts typecheck without it, in CI too; when
// the file is present, TypeScript reads the real JSON instead.
declare module '*/serviceAccountKey.json' {
    const serviceAccount: Record<string, string>
    export default serviceAccount
}
