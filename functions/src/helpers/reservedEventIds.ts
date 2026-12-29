// The first segment of every path that is not an event: the app serves an
// event at /<event id>, so an event with one of these ids could not be opened.
// Shared by the admin (projectUtils.ts) and the API (eventSettings.ts). No
// Firebase import here: the admin bundles it.

/** Routes of the app, see src/App.tsx. `l` has no route today, `404` is a page. */
const APP_PATHS = ['admin', 'superadmin', 'l', '404']

/**
 * Pages of the website (website/), which Firebase Hosting serves before the
 * app. `fr` is also shorter than an event id may be.
 */
const WEBSITE_PATHS = ['contact', 'help', 'legal', 'fr']

export const RESERVED_EVENT_IDS: readonly string[] = [
    ...APP_PATHS,
    ...WEBSITE_PATHS,
]

/** Routes match whatever the case is. */
export const isReservedEventId = (id: string) =>
    RESERVED_EVENT_IDS.includes(id.toLowerCase())
