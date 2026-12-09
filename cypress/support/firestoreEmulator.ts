// Direct access to the test project data on the Firestore emulator, as the
// owner: the "Bearer owner" token bypasses the security rules.
//
// The feedback app shows the vote counts of a talk from its aggregated votes,
// projects/{projectId}/sessionVotes/{talkId}. The aggregateVotes Cloud
// Functions write them after each user vote, a few hundred milliseconds later,
// or seconds when the functions emulator starts a new worker. The app counts
// the user's own vote locally at once, so the page alone can't tell when a
// trigger ran: a test that ends with triggers still running changes the counts
// the next test starts from. waitForAggregatedTalkVotes waits for them.

const OWNER_HEADERS = { Authorization: 'Bearer owner' }
const POLL_INTERVAL_MS = 200
const AGGREGATION_TIMEOUT_MS = 20_000

const testProjectUrl = (path = '') =>
    `http://127.0.0.1:8080/v1/projects/${Cypress.expose('firebaseProjectId')}/databases/(default)/documents/projects/${Cypress.expose('firestoreTestProjectId')}${path}`

/** A Firestore REST API value, only the kinds the aggregated votes hold. */
interface FirestoreValue {
    integerValue?: string
    doubleValue?: number
    stringValue?: string
    booleanValue?: boolean
    timestampValue?: string
    nullValue?: null
    mapValue?: { fields?: Record<string, FirestoreValue> }
}

type DecodedValue = number | string | boolean | null | DecodedMap
interface DecodedMap {
    [key: string]: DecodedValue
}

const decodeValue = (value: FirestoreValue): DecodedValue => {
    if (value.integerValue !== undefined) {
        return Number(value.integerValue)
    }
    if (value.doubleValue !== undefined) {
        return value.doubleValue
    }
    if (value.mapValue !== undefined) {
        return decodeFields(value.mapValue.fields)
    }
    return (
        value.stringValue ?? value.timestampValue ?? value.booleanValue ?? null
    )
}

const decodeFields = (
    fields: Record<string, FirestoreValue> = {}
): DecodedMap =>
    Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [key, decodeValue(value)])
    )

/** A text vote in the aggregated votes, `{}` once deleted. */
export interface AggregatedTextVote {
    text?: string
    plus?: number
}

/**
 * The aggregated votes of a talk, by vote item id: the count of a boolean vote
 * item, the text votes of a text vote item by vote id.
 */
export type AggregatedTalkVotes = Record<
    string,
    number | Record<string, AggregatedTextVote>
>

/** The aggregated votes of a talk, `{}` before its first vote. */
export const getAggregatedTalkVotes = (
    talkId: string
): Cypress.Chainable<AggregatedTalkVotes> =>
    cy
        .request<{ fields?: Record<string, FirestoreValue> }>({
            url: testProjectUrl(`/sessionVotes/${talkId}`),
            headers: OWNER_HEADERS,
            failOnStatusCode: false,
            log: false,
        })
        .then((response) => {
            if (response.status === 404) {
                return {}
            }
            expect(response.status, 'aggregated votes request').to.equal(200)
            // Firestore boundary: sessionVotes documents are aggregated votes
            return decodeFields(response.body.fields) as AggregatedTalkVotes
        })

/** The count of a boolean vote item, 0 before its first vote. */
export const booleanVoteCount = (
    votes: AggregatedTalkVotes,
    voteItemId: string
): number => {
    const count = votes[voteItemId]
    return typeof count === 'number' ? count : 0
}

/** The text vote with this text on a text vote item, if any. */
export const findTextVote = (
    votes: AggregatedTalkVotes,
    voteItemId: string,
    text: string
): AggregatedTextVote | undefined => {
    const textVotes = votes[voteItemId]
    return typeof textVotes === 'object'
        ? Object.values(textVotes).find((vote) => vote.text === text)
        : undefined
}

/**
 * Waits until the aggregated votes of the talk satisfy `isReached`: the
 * aggregation triggers of the votes cast so far ran. Fails after 20 seconds.
 */
export const waitForAggregatedTalkVotes = (
    talkId: string,
    description: string,
    isReached: (votes: AggregatedTalkVotes) => boolean
): Cypress.Chainable<AggregatedTalkVotes> => {
    const deadline = Date.now() + AGGREGATION_TIMEOUT_MS
    cy.log(`Wait for the aggregated votes: ${description}`)

    const poll = (): Cypress.Chainable<AggregatedTalkVotes> =>
        getAggregatedTalkVotes(talkId).then((votes) => {
            if (isReached(votes)) {
                return cy.wrap(votes, { log: false })
            }
            if (Date.now() > deadline) {
                throw new Error(
                    `Aggregated votes not reached after ${AGGREGATION_TIMEOUT_MS}ms: ${description}, last: ${JSON.stringify(votes)}`
                )
            }
            // A polling interval, not a guess of how long the trigger takes
            return cy.wait(POLL_INTERVAL_MS, { log: false }).then(poll)
        })

    return poll()
}

/** Changes fields of the test project document. */
export const updateTestProject = (fields: Record<string, FirestoreValue>) =>
    cy.request({
        method: 'PATCH',
        url: `${testProjectUrl()}?${Object.keys(fields)
            .map((field) => `updateMask.fieldPaths=${field}`)
            .join('&')}`,
        headers: OWNER_HEADERS,
        body: { fields },
    })
