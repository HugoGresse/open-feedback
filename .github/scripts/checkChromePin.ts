// Opens, updates or closes one issue when the Chrome for Testing build pinned
// in the E2E workflow falls a major behind the stable channel.
// Run by .github/workflows/chrome-for-testing-pin.yml with Node's type
// stripping (no install step):
//   GITHUB_REPOSITORY=owner/repo DRY_RUN=true node .github/scripts/checkChromePin.ts
// DRY_RUN=true only reads (no token needed for a public repository).

import { appendFile, readFile } from 'node:fs/promises'
import {
    type Decision,
    decide,
    E2E_WORKFLOW_PATH,
    findReminderIssue,
    type Issue,
    LAST_KNOWN_GOOD_VERSIONS_URL,
    parsePinnedVersion,
    parseStableVersion,
} from './chromeForTesting.ts'

const REQUEST_TIMEOUT_MS = 30_000
const ISSUES_PAGE_SIZE = 100

const env = process.env
const repository = env.GITHUB_REPOSITORY
if (!repository) {
    throw new Error('GITHUB_REPOSITORY (owner/repo) is required')
}
const dryRun = env.DRY_RUN === 'true'
const token = env.GITHUB_TOKEN
if (!dryRun && !token) {
    throw new Error('GITHUB_TOKEN is required unless DRY_RUN=true')
}
const apiUrl = env.GITHUB_API_URL ?? 'https://api.github.com'
const repositoryUrl = `${env.GITHUB_SERVER_URL ?? 'https://github.com'}/${repository}`

// One line per event, key=value fields: readable in the Actions log.
const log = (message: string, fields: Record<string, unknown> = {}) =>
    process.stdout.write(
        `${[
            message,
            ...Object.entries(fields).map(
                ([key, value]) => `${key}=${JSON.stringify(value)}`
            ),
        ].join(' ')}\n`
    )

const fetchJson = async (url: string, init: RequestInit = {}) => {
    const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) {
        throw new Error(
            `${init.method ?? 'GET'} ${url}: ${response.status} ${await response.text()}`
        )
    }
    return response.json() as Promise<unknown>
}

const github = (path: string, init: RequestInit = {}) =>
    fetchJson(`${apiUrl}/repos/${repository}${path}`, {
        ...init,
        headers: {
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'chrome-for-testing-pin',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
    })

// Open issues created by this workflow's token (github-actions[bot]).
const listBotIssues = async () => {
    const issues: Array<Issue & { pull_request?: unknown }> = []
    for (let page = 1; ; page++) {
        const batch = (await github(
            `/issues?state=open&creator=${encodeURIComponent('github-actions[bot]')}&per_page=${ISSUES_PAGE_SIZE}&page=${page}`
        )) as Array<Issue & { pull_request?: unknown }>
        issues.push(...batch)
        if (batch.length < ISSUES_PAGE_SIZE) {
            return issues
        }
    }
}

const apply = async (decision: Decision) => {
    switch (decision.action) {
        case 'open': {
            const created = (await github('/issues', {
                method: 'POST',
                body: JSON.stringify({
                    title: decision.title,
                    body: decision.body,
                }),
            })) as { html_url: string }
            return created.html_url
        }
        case 'update': {
            const updated = (await github(`/issues/${decision.issueNumber}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    title: decision.title,
                    body: decision.body,
                }),
            })) as { html_url: string }
            return updated.html_url
        }
        case 'close': {
            await github(`/issues/${decision.issueNumber}/comments`, {
                method: 'POST',
                body: JSON.stringify({ body: decision.comment }),
            })
            const closed = (await github(`/issues/${decision.issueNumber}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    state: 'closed',
                    state_reason: 'completed',
                }),
            })) as { html_url: string }
            return closed.html_url
        }
        case 'none':
            return undefined
    }
}

const describe = (decision: Decision) => {
    switch (decision.action) {
        case 'open':
            return `open an issue "${decision.title}"`
        case 'update':
            return `update issue #${decision.issueNumber} to "${decision.title}"`
        case 'close':
            return `close issue #${decision.issueNumber}`
        case 'none':
            return `nothing to do: ${decision.reason}`
    }
}

const pinned = parsePinnedVersion(await readFile(E2E_WORKFLOW_PATH, 'utf8'))
const stable = parseStableVersion(await fetchJson(LAST_KNOWN_GOOD_VERSIONS_URL))
log('versions', { pinned, stable })

const issue = findReminderIssue(await listBotIssues())
log('reminder issue', { number: issue?.number ?? null })

const decision = decide({ pinned, stable, issue, repositoryUrl })
const url = dryRun ? undefined : await apply(decision)
const summary = `${dryRun ? 'Dry run, would ' : ''}${describe(decision)}${url ? ` (${url})` : ''}`
log(summary, { action: decision.action, dryRun })

if (env.GITHUB_STEP_SUMMARY) {
    await appendFile(
        env.GITHUB_STEP_SUMMARY,
        `### Chrome for Testing pin\n\n- Pinned in \`${E2E_WORKFLOW_PATH}\`: ${pinned}\n- Latest stable: ${stable}\n- ${summary}\n`
    )
}
