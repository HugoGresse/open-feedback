// Values of the app (.env files, or the environment in the CI). They are
// public: whatever a page uses is in its HTML.
const env = import.meta.env

const isUsingEmulators = env.VITE_EMULATORS === 'true'
const projectId = env.VITE_PROJECT_ID

/** Without a key (previews, local builds), the contact page has no form. */
export const RECAPTCHA_SITE_KEY = env.VITE_RECAPTCHAV3_SITE_KEY || undefined

export const CONTACT_URL = isUsingEmulators
    ? `http://127.0.0.1:5001/${projectId}/us-central1/sendContactEmail`
    : `https://us-central1-${projectId}.cloudfunctions.net/sendContactEmail`

/** List of the sponsors, as in the app (useOSSSponsors.ts). */
export const SPONSORS_URL = env.VITE_OPEN_SPONSORS || undefined
