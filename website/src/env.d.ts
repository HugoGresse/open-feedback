interface ImportMetaEnv {
    readonly VITE_EMULATORS?: string
    readonly VITE_PROJECT_ID?: string
    readonly VITE_RECAPTCHAV3_SITE_KEY?: string
    readonly VITE_OPEN_SPONSORS?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
