// Pure logic of the Chrome for Testing pin check (see checkChromePin.ts):
// what is pinned, what is stable, and what to do with the reminder issue.

export const E2E_WORKFLOW_PATH = '.github/workflows/test-e2e.yml'
export const LAST_KNOWN_GOOD_VERSIONS_URL =
    'https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions.json'
// Hidden first line of the issue body: finds the reminder issue again on the
// next run and records the versions it was written for, so the issue is only
// rewritten when they change (edits by people stay until then).
const MARKER_PREFIX = '<!-- chrome-for-testing-pin'
const MARKER = /<!-- chrome-for-testing-pin pinned=(\S+) stable=(\S+) -->/

export const issueMarker = (pinned: string, stable: string): string =>
    `${MARKER_PREFIX} pinned=${pinned} stable=${stable} -->`

const VERSION = /^\d+\.\d+\.\d+\.\d+$/

export interface Issue {
    number: number
    title: string
    body: string | null
}

export type Decision =
    | { action: 'open'; title: string; body: string }
    | { action: 'update'; issueNumber: number; title: string; body: string }
    | { action: 'close'; issueNumber: number; comment: string }
    | { action: 'none'; reason: string }

export const parsePinnedVersion = (workflow: string): string => {
    const match = /^\s*CHROME_VERSION:\s*['"]?([\d.]+)['"]?\s*(#.*)?$/m.exec(
        workflow
    )
    if (!match || !VERSION.test(match[1])) {
        throw new Error(
            `No "CHROME_VERSION: <a.b.c.d>" line in ${E2E_WORKFLOW_PATH}`
        )
    }
    return match[1]
}

export const parseStableVersion = (json: unknown): string => {
    const version = (
        json as { channels?: { Stable?: { version?: unknown } } } | null
    )?.channels?.Stable?.version
    if (typeof version !== 'string' || !VERSION.test(version)) {
        throw new Error(
            `No channels.Stable.version in ${LAST_KNOWN_GOOD_VERSIONS_URL}`
        )
    }
    return version
}

export const majorOf = (version: string): number =>
    Number.parseInt(version.split('.')[0], 10)

export const issueTitle = (pinned: string, stable: string): string =>
    `E2E: bump Chrome for Testing ${majorOf(pinned)} → ${majorOf(stable)}`

export const issueBody = ({
    pinned,
    stable,
    repositoryUrl,
}: {
    pinned: string
    stable: string
    repositoryUrl: string
}): string => {
    const e2eWorkflow = `${repositoryUrl}/blob/HEAD/${E2E_WORKFLOW_PATH}`
    return `${issueMarker(pinned, stable)}
The E2E workflow pins Chrome for Testing **${pinned}** (\`CHROME_VERSION\` in [\`${E2E_WORKFLOW_PATH}\`](${e2eWorkflow})). The latest stable is **${stable}**.

The pin keeps the 3 parallel Cypress containers on the same Chrome, which Cypress Cloud requires. It does not move by itself, and Dependabot cannot bump it. To bump it:

1. Check that the pinned Cypress supports Chrome ${majorOf(stable)} ([changelog](https://docs.cypress.io/app/references/changelog)); bump Cypress first if it does not.
2. Set \`CHROME_VERSION: ${stable}\` in \`${E2E_WORKFLOW_PATH}\` (versions: [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/)).
3. Open a PR: its E2E run is the check.

This issue is opened, updated and closed by the weekly [\`chrome-for-testing-pin\`](${repositoryUrl}/blob/HEAD/.github/workflows/chrome-for-testing-pin.yml) workflow. It closes once the pinned major catches up with stable; closed by hand, it opens again on the next run while the pin is behind.
`
}

export const decide = ({
    pinned,
    stable,
    issue,
    repositoryUrl,
}: {
    pinned: string
    stable: string
    issue: Issue | undefined
    repositoryUrl: string
}): Decision => {
    const behind = majorOf(stable) > majorOf(pinned)
    if (!behind) {
        return issue
            ? {
                  action: 'close',
                  issueNumber: issue.number,
                  comment: `The pin is now Chrome for Testing ${pinned}, latest stable is ${stable}: closing.`,
              }
            : {
                  action: 'none',
                  reason: `Pinned ${pinned} is not behind stable ${stable}.`,
              }
    }
    const title = issueTitle(pinned, stable)
    const body = issueBody({ pinned, stable, repositoryUrl })
    if (!issue) {
        return { action: 'open', title, body }
    }
    const written = MARKER.exec(issue.body ?? '')
    if (written?.[1] === pinned && written[2] === stable) {
        return {
            action: 'none',
            reason: `Issue #${issue.number} is up to date.`,
        }
    }
    return { action: 'update', issueNumber: issue.number, title, body }
}

// The oldest open issue carrying the marker: a duplicate opened by a
// concurrent run is ignored rather than updated twice.
export const findReminderIssue = (
    issues: ReadonlyArray<Issue & { pull_request?: unknown }>
): Issue | undefined =>
    issues
        .filter((issue) => !issue.pull_request)
        .filter((issue) => issue.body?.includes(MARKER_PREFIX))
        .sort((a, b) => a.number - b.number)[0]
