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

const documentUrl = (path: string) =>
    `http://127.0.0.1:8080/v1/projects/${Cypress.expose('firebaseProjectId')}/databases/(default)/documents/${path}`
const testProjectUrl = (
    path = '',
    eventId = Cypress.expose('firestoreTestProjectId')
) => documentUrl(`projects/${eventId}${path}`)

/** A Firestore REST API value, only the kinds the aggregated votes hold. */
interface FirestoreValue {
    integerValue?: string
    doubleValue?: number
    stringValue?: string
    booleanValue?: boolean
    timestampValue?: string
    nullValue?: null
    arrayValue?: { values?: FirestoreValue[] }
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

/**
 * The aggregated votes of a talk, `{}` before its first vote. The comments of
 * an event with private comments are in privateSessionVotes.
 */
export const getAggregatedTalkVotes = (
    talkId: string,
    collection: 'sessionVotes' | 'privateSessionVotes' = 'sessionVotes'
): Cypress.Chainable<AggregatedTalkVotes> =>
    cy
        .request<{ fields?: Record<string, FirestoreValue> }>({
            url: testProjectUrl(`/${collection}/${talkId}`),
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

/**
 * Waits until a talk of any event has these counts of votes by step on one of
 * its scales.
 */
export const waitForScaleCounts = (
    eventId: string,
    talkId: string,
    expected: Record<string, number>
) =>
    pollUntil(
        `the votes on a scale: ${JSON.stringify(expected)}`,
        () =>
            cy
                .request<{ fields?: Record<string, FirestoreValue> }>({
                    url: testProjectUrl(`/sessionVotes/${talkId}`, eventId),
                    headers: OWNER_HEADERS,
                    failOnStatusCode: false,
                    log: false,
                })
                .then(({ body }) =>
                    cy.wrap(Object.values(decodeFields(body.fields)), {
                        log: false,
                    })
                ),
        (votes) => votes.some((counts) => Cypress._.isEqual(counts, expected))
    )

/** The count of a boolean vote item, 0 before its first vote. */
export const booleanVoteCount = (
    votes: AggregatedTalkVotes,
    voteItemId: string
): number => {
    const count = votes[voteItemId]
    return typeof count === 'number' ? count : 0
}

/** The text votes of a text vote item, by vote id. */
const getTextVotes = (
    votes: AggregatedTalkVotes,
    voteItemId: string
): AggregatedTextVote[] => {
    const textVotes = votes[voteItemId]
    return typeof textVotes === 'object' && textVotes !== null
        ? Object.values(textVotes).filter(
              (vote) => typeof vote === 'object' && vote !== null
          )
        : []
}

/** The id of the text vote with this text on a text vote item, if any. */
export const findTextVoteId = (
    votes: AggregatedTalkVotes,
    voteItemId: string,
    text: string
): string | undefined =>
    Object.entries(votes[voteItemId] ?? {}).find(
        ([, vote]) => vote?.text === text
    )?.[0]

/** The text vote with this text on a text vote item, if any. */
export const findTextVote = (
    votes: AggregatedTalkVotes,
    voteItemId: string,
    text: string
): AggregatedTextVote | undefined =>
    getTextVotes(votes, voteItemId).find((vote) => vote.text === text)

/**
 * Reads with `read` until `isReached` accepts the value, every 200ms, for 20
 * seconds from the moment the wait starts (not when it is queued).
 */
const pollUntil = <T>(
    description: string,
    read: () => Cypress.Chainable<T>,
    isReached: (value: T) => unknown
): Cypress.Chainable<T> =>
    cy.log(`Wait for ${description}`).then(() => {
        const deadline = Date.now() + AGGREGATION_TIMEOUT_MS
        const poll = (): Cypress.Chainable<T> =>
            read().then((value) => {
                if (isReached(value)) {
                    return cy.wrap(value, { log: false })
                }
                if (Date.now() > deadline) {
                    throw new Error(
                        `Not reached after ${AGGREGATION_TIMEOUT_MS}ms: ${description}, last: ${JSON.stringify(value)}`
                    )
                }
                // A polling interval, not a guess of how long the trigger takes
                return cy.wait(POLL_INTERVAL_MS, { log: false }).then(poll)
            })
        return poll()
    })

/**
 * Waits until the aggregated votes of the talk satisfy `isReached`: the
 * aggregation triggers of the votes cast so far ran.
 */
export const waitForAggregatedTalkVotes = (
    talkId: string,
    description: string,
    isReached: (votes: AggregatedTalkVotes) => unknown,
    collection?: 'sessionVotes' | 'privateSessionVotes'
): Cypress.Chainable<AggregatedTalkVotes> =>
    pollUntil(
        `the aggregated votes: ${description}`,
        () => getAggregatedTalkVotes(talkId, collection),
        isReached
    )

/** The status of a read of the test project data by someone not signed in. */
export const getPublicReadStatus = (path: string): Cypress.Chainable<number> =>
    cy
        .request({ url: testProjectUrl(path), failOnStatusCode: false })
        .then((response) => response.status)

/** A `userVotes` document, the fields the aggregation reads. */
interface UserVote {
    voteItemId?: string
    status?: string
    text?: string
    voteType?: string
}

interface RunQueryResult {
    document?: { fields?: Record<string, FirestoreValue> }
}

/** The user votes of a talk, all users and statuses. */
const getTalkUserVotes = (talkId: string): Cypress.Chainable<UserVote[]> =>
    cy
        .request<RunQueryResult[]>({
            method: 'POST',
            url: `${testProjectUrl()}:runQuery`,
            headers: OWNER_HEADERS,
            body: {
                structuredQuery: {
                    from: [{ collectionId: 'userVotes' }],
                    where: {
                        fieldFilter: {
                            field: { fieldPath: 'talkId' },
                            op: 'EQUAL',
                            value: { stringValue: talkId },
                        },
                    },
                },
            },
            log: false,
        })
        .then((response) =>
            response.body.flatMap(({ document }) =>
                // Firestore boundary: userVotes documents are user votes
                document ? [decodeFields(document.fields) as UserVote] : []
            )
        )

/**
 * Writes these fields of a user vote as its author would, creating it when it
 * doesn't exist: the page under test is not told about it.
 */
export const saveUserVote = (
    voteId: string,
    fields: Record<string, FirestoreValue>
) =>
    cy.request({
        method: 'PATCH',
        url: `${testProjectUrl(`/userVotes/${voteId}`)}?${Object.keys(fields)
            .map(
                (field) =>
                    `updateMask.fieldPaths=${encodeURIComponent(toFieldPath(field))}`
            )
            .join('&')}`,
        headers: OWNER_HEADERS,
        body: { fields },
    })

/** The stored status of a user vote, null when it has none. */
export const getUserVoteStatus = (
    voteId: string
): Cypress.Chainable<string | null> =>
    cy
        .request<{ fields?: Record<string, FirestoreValue> }>({
            url: testProjectUrl(`/userVotes/${voteId}`),
            headers: OWNER_HEADERS,
        })
        .then(({ body }) => body.fields?.status?.stringValue ?? null)

/** Waits until a user vote has a stored creation date, and gives it. */
export const waitForUserVoteDate = (
    voteId: string
): Cypress.Chainable<string | null> =>
    pollUntil(
        'the creation date of the vote',
        () =>
            cy
                .request<{ fields?: Record<string, FirestoreValue> }>({
                    url: testProjectUrl(`/userVotes/${voteId}`),
                    headers: OWNER_HEADERS,
                    log: false,
                })
                .then(({ body }) =>
                    cy.wrap(body.fields?.createdAt?.timestampValue ?? null, {
                        log: false,
                    })
                ),
        (date) => date !== null
    )

/**
 * Deletes a comment and its result, as the reset of the votes does: the page
 * under test is not told.
 */
export const resetComment = (
    talkId: string,
    voteItemId: string,
    voteId: string
) => {
    cy.request({
        method: 'DELETE',
        url: testProjectUrl(`/userVotes/${voteId}`),
        headers: OWNER_HEADERS,
    })
    const path = [voteItemId, voteId].map(toFieldPath).join('.')
    // A field of the mask without a value is removed
    cy.request({
        method: 'PATCH',
        url: `${testProjectUrl(`/sessionVotes/${talkId}`)}?updateMask.fieldPaths=${encodeURIComponent(path)}`,
        headers: OWNER_HEADERS,
        body: { fields: {} },
    })
}

const isActive = (vote: UserVote) => vote.status === 'active'

/**
 * Whether the aggregated votes count every active user vote of these vote
 * items (boolean counts, text votes present), so no aggregation trigger of
 * them is still running.
 */
const isAggregationSettled = (
    votes: AggregatedTalkVotes,
    userVotes: UserVote[],
    booleanVoteItemIds: string[],
    textVoteItemIds: string[]
) =>
    booleanVoteItemIds.every(
        (voteItemId) =>
            booleanVoteCount(votes, voteItemId) ===
            userVotes.filter(
                (vote) => vote.voteItemId === voteItemId && isActive(vote)
            ).length
    ) &&
    textVoteItemIds.every((voteItemId) => {
        const aggregatedTexts = getTextVotes(votes, voteItemId)
            .map((vote) => vote.text)
            .filter((text) => text !== undefined)
            .sort()
        const activeTexts = userVotes
            .filter(
                (vote) =>
                    vote.voteItemId === voteItemId &&
                    isActive(vote) &&
                    vote.voteType !== 'textPlus' &&
                    vote.text !== undefined
            )
            .map((vote) => vote.text)
            .sort()
        return JSON.stringify(aggregatedTexts) === JSON.stringify(activeTexts)
    })

/**
 * Waits until no aggregation trigger of these vote items of the talk is still
 * running, for instance from a failed test attempt that a retry follows. Call
 * it before the page loads the talk: it reads the vote results once.
 */
export const waitForSettledTalkVotes = (
    talkId: string,
    booleanVoteItemIds: string[],
    textVoteItemIds: string[]
): Cypress.Chainable<AggregatedTalkVotes> =>
    pollUntil(
        'the aggregation of every vote of the talk',
        () =>
            getAggregatedTalkVotes(talkId).then((votes) =>
                getTalkUserVotes(talkId).then((userVotes) => ({
                    votes,
                    userVotes,
                }))
            ),
        ({ votes, userVotes }) =>
            isAggregationSettled(
                votes,
                userVotes,
                booleanVoteItemIds,
                textVoteItemIds
            )
    ).then(({ votes }) => votes)

// A field path segment that is not a plain identifier is quoted with backticks
const toFieldPath = (field: string) =>
    /^[A-Za-z_][A-Za-z0-9_]*$/.test(field)
        ? field
        : `\`${field.replaceAll('\\', '\\\\').replaceAll('`', '\\`')}\``

/**
 * Changes fields of the test project document, `undefined` removes one. Fails if it doesn't exist,
 * for instance on the wrong Firebase project, instead of creating it.
 */
export const updateTestProject = (
    fields: Record<string, FirestoreValue | undefined>
) =>
    cy.request({
        method: 'PATCH',
        url: `${testProjectUrl()}?${[
            ...Object.keys(fields).map(
                (field) =>
                    `updateMask.fieldPaths=${encodeURIComponent(toFieldPath(field))}`
            ),
            'currentDocument.exists=true',
        ].join('&')}`,
        headers: OWNER_HEADERS,
        body: { fields },
    })

const COMMENT_VOTE_ITEM_ID = 'QsaKifIocXRP2IdAzMOW'

/**
 * Posts comments on a talk of the test project, as other users would. The
 * specs share this project: pass the ids to removeComments afterwards.
 */
export const addComments = (
    talkId: string,
    comments: { id: string; text: string; isHidden?: boolean }[]
) => {
    const now = { timestampValue: new Date().toISOString() }
    for (const { id, text, isHidden } of comments) {
        cy.request({
            method: 'PATCH',
            url: testProjectUrl(`/userVotes/${id}`),
            headers: OWNER_HEADERS,
            body: {
                fields: {
                    projectId: {
                        stringValue: Cypress.expose('firestoreTestProjectId'),
                    },
                    talkId: { stringValue: talkId },
                    voteItemId: { stringValue: COMMENT_VOTE_ITEM_ID },
                    userId: { stringValue: `user-${id}` },
                    status: { stringValue: isHidden ? 'hidden' : 'active' },
                    text: { stringValue: text },
                    createdAt: now,
                    updatedAt: now,
                    ...(isHidden && { hiddenAt: now }),
                },
            },
        })
    }
    const visibleTexts = comments
        .filter(({ isHidden }) => !isHidden)
        .map(({ text }) => text)
    return waitForAggregatedTalkVotes(talkId, 'the added comments', (votes) =>
        visibleTexts.every((text) =>
            findTextVote(votes, COMMENT_VOTE_ITEM_ID, text)
        )
    )
}

/** Out of the results of the talk too: only an update of a vote changes them. */
export const removeComments = (talkId: string, ids: string[]) => {
    for (const id of ids) {
        cy.request({
            method: 'PATCH',
            url: testProjectUrl(
                `/userVotes/${id}?updateMask.fieldPaths=status`
            ),
            headers: OWNER_HEADERS,
            body: { fields: { status: { stringValue: 'deleted' } } },
        })
    }
    waitForAggregatedTalkVotes(talkId, 'the removed comments', (votes) => {
        const comments = votes[COMMENT_VOTE_ITEM_ID]
        return (
            typeof comments !== 'object' ||
            ids.every((id) => comments[id]?.text === undefined)
        )
    })
    for (const id of ids) {
        cy.request({
            method: 'DELETE',
            url: testProjectUrl(`/userVotes/${id}`),
            headers: OWNER_HEADERS,
        })
    }
}

/** Adds talks to the test project: pass the ids to removeTalks afterwards. */
export const addTalks = (talks: { id: string; title: string }[]) => {
    for (const { id, title } of talks) {
        cy.request({
            method: 'PATCH',
            url: testProjectUrl(`/talks/${id}`),
            headers: OWNER_HEADERS,
            body: {
                fields: {
                    id: { stringValue: id },
                    title: { stringValue: title },
                },
            },
        })
    }
}

export const removeTalks = (ids: string[]) => {
    for (const id of ids) {
        cy.request({
            method: 'DELETE',
            url: testProjectUrl(`/talks/${id}`),
            headers: OWNER_HEADERS,
        })
    }
}

/** A new event has a key: only the older ones generate their first one. */
export const removeApiKey = () =>
    cy.request({
        method: 'DELETE',
        url: testProjectUrl('/private/integration'),
        headers: OWNER_HEADERS,
    })

/** The dashboard makes it again when it is opened. */
export const removeVoteSummary = () =>
    cy.request({
        method: 'DELETE',
        url: testProjectUrl('/private/voteSummary'),
        headers: OWNER_HEADERS,
    })

const userIds = (ids: string[]): FirestoreValue => ({
    arrayValue: { values: ids.map((id) => ({ stringValue: id })) },
})

/** Creates or replaces an organization owned by someone else. */
export const saveOrganization = (
    organizationId: string,
    { editors, viewers }: { editors: string[]; viewers: string[] }
) =>
    cy.request({
        method: 'PATCH',
        url: documentUrl(`organizations/${organizationId}`),
        headers: OWNER_HEADERS,
        body: {
            fields: {
                name: { stringValue: 'Moderated organization' },
                ownerUserId: { stringValue: 'someoneElse' },
                adminUserIds: userIds(['someoneElse']),
                editorUserIds: userIds(['someoneElse', ...editors]),
                viewerUserIds: userIds(['someoneElse', ...viewers]),
            },
        },
    })

export const deleteOrganization = (organizationId: string) =>
    cy.request({
        method: 'DELETE',
        url: documentUrl(`organizations/${organizationId}`),
        headers: OWNER_HEADERS,
    })
