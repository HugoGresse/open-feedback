import { describe, expect, it } from 'vitest'
import {
    decide,
    findReminderIssue,
    issueBody,
    issueMarker,
    issueTitle,
    majorOf,
    parsePinnedVersion,
    parseStableVersion,
} from './chromeForTesting.ts'

const repositoryUrl = 'https://github.com/owner/repo'

describe('parsePinnedVersion', () => {
    it('reads the CHROME_VERSION env of the workflow', () => {
        const workflow = `env:\n  E2E_PROJECT_ID: demo\n  # comment\n  CHROME_VERSION: 158.0.8127.107\njobs:\n`
        expect(parsePinnedVersion(workflow)).toBe('158.0.8127.107')
    })

    it('accepts quotes and a trailing comment', () => {
        expect(
            parsePinnedVersion(`  CHROME_VERSION: '158.0.8127.107' # pin\n`)
        ).toBe('158.0.8127.107')
    })

    it('ignores the expression that uses it', () => {
        expect(() =>
            // biome-ignore lint/suspicious/noTemplateCurlyInString: a GitHub Actions expression, not a JS template
            parsePinnedVersion('chrome-version: ${{ env.CHROME_VERSION }}\n')
        ).toThrow(/CHROME_VERSION/)
    })

    it('rejects a channel name instead of a build', () => {
        expect(() => parsePinnedVersion('  CHROME_VERSION: stable\n')).toThrow()
        expect(() => parsePinnedVersion('  CHROME_VERSION: 158\n')).toThrow()
    })
})

describe('parseStableVersion', () => {
    it('reads channels.Stable.version', () => {
        expect(
            parseStableVersion({
                channels: {
                    Stable: { channel: 'Stable', version: '159.0.8154.59' },
                    Beta: { channel: 'Beta', version: '160.0.8195.7' },
                },
            })
        ).toBe('159.0.8154.59')
    })

    it('rejects an unexpected payload', () => {
        expect(() => parseStableVersion(null)).toThrow(/Stable/)
        expect(() => parseStableVersion({ channels: {} })).toThrow(/Stable/)
        expect(() =>
            parseStableVersion({ channels: { Stable: { version: 159 } } })
        ).toThrow(/Stable/)
    })
})

describe('majorOf', () => {
    it('compares majors numerically', () => {
        expect(majorOf('99.0.1.2')).toBeLessThan(majorOf('100.0.0.0'))
    })
})

describe('decide', () => {
    const behind = { pinned: '158.0.8127.107', stable: '159.0.8154.59' }

    it('does nothing when the pin is on the stable major', () => {
        expect(
            decide({
                pinned: '158.0.8127.107',
                stable: '158.0.8127.140',
                issue: undefined,
                repositoryUrl,
            }).action
        ).toBe('none')
    })

    it('opens an issue when stable is a major ahead', () => {
        const decision = decide({ ...behind, issue: undefined, repositoryUrl })
        expect(decision).toEqual({
            action: 'open',
            title: 'E2E: bump Chrome for Testing 158 → 159',
            body: issueBody({ ...behind, repositoryUrl }),
        })
        expect(decision.action === 'open' && decision.body).toContain(
            '<!-- chrome-for-testing-pin pinned=158.0.8127.107 stable=159.0.8154.59 -->'
        )
    })

    it('says so when the pin is ahead of stable', () => {
        expect(
            decide({
                pinned: '160.0.8200.1',
                stable: '159.0.8154.59',
                issue: undefined,
                repositoryUrl,
            })
        ).toEqual({
            action: 'none',
            reason: 'Pinned 160.0.8200.1 is not behind stable 159.0.8154.59.',
        })
    })

    it('leaves an up-to-date issue alone', () => {
        const issue = {
            number: 7,
            title: issueTitle(behind.pinned, behind.stable),
            body: issueBody({ ...behind, repositoryUrl }),
        }
        expect(decide({ ...behind, issue, repositoryUrl }).action).toBe('none')
    })

    it('keeps edits people made while the versions are unchanged', () => {
        const issue = {
            number: 7,
            title: 'Blocked by Cypress',
            // Saved from the web UI: CRLF line endings and a note.
            body: `${issueBody({ ...behind, repositoryUrl }).replaceAll('\n', '\r\n')}\r\nWaiting for Cypress 16.6.`,
        }
        expect(decide({ ...behind, issue, repositoryUrl }).action).toBe('none')
    })

    it('updates the issue when stable moves on', () => {
        const issue = {
            number: 7,
            title: issueTitle(behind.pinned, behind.stable),
            body: issueBody({ ...behind, repositoryUrl }),
        }
        expect(
            decide({
                pinned: behind.pinned,
                stable: '160.0.8200.1',
                issue,
                repositoryUrl,
            })
        ).toMatchObject({
            action: 'update',
            issueNumber: 7,
            title: 'E2E: bump Chrome for Testing 158 → 160',
        })
    })

    it('closes the issue once the pin catches up', () => {
        expect(
            decide({
                pinned: '159.0.8154.59',
                stable: '159.0.8154.59',
                issue: {
                    number: 7,
                    title: 'old',
                    body: issueMarker('158.0.8127.107', '159.0.8154.59'),
                },
                repositoryUrl,
            })
        ).toMatchObject({ action: 'close', issueNumber: 7 })
    })
})

describe('findReminderIssue', () => {
    it('picks the oldest open issue with the marker, never a PR', () => {
        const marker = issueMarker('158.0.8127.107', '159.0.8154.59')
        expect(
            findReminderIssue([
                { number: 12, title: 'dup', body: `${marker}\nx` },
                {
                    number: 3,
                    title: 'pr',
                    body: marker,
                    pull_request: {},
                },
                { number: 5, title: 'other', body: 'unrelated' },
                { number: 9, title: 'reminder', body: `${marker}\ny` },
                { number: 1, title: 'empty', body: null },
            ])?.number
        ).toBe(9)
    })

    it('returns undefined without one', () => {
        expect(findReminderIssue([])).toBeUndefined()
    })
})
