import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { TextVoteItem } from './TextVoteItem'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}))

const render = (onVoteHideClick?: () => void) =>
    renderToStaticMarkup(
        createElement(TextVoteItem, {
            vote: {
                voteId: 'v1',
                talkId: 't1',
                status: 'hidden',
                text: 'Hello',
            },
            onVoteExpandClick: vi.fn(),
            onVoteHideClick,
        })
    )

test('shows a comment without a date', () => {
    expect(render(vi.fn())).toContain('Hello')
})

test('has a button to moderate only for who can', () => {
    expect(render(vi.fn())).toContain('moderation.unhideDialogConfirm')
    expect(render()).toContain('Hello')
    expect(render()).not.toContain('button')
})
