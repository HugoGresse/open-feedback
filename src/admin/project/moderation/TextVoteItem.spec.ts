import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { TextVoteItem } from './TextVoteItem'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}))

test('shows a comment without a date', () => {
    const html = renderToStaticMarkup(
        createElement(TextVoteItem, {
            vote: {
                voteId: 'v1',
                talkId: 't1',
                status: 'hidden',
                text: 'Hello',
            },
            onVoteExpandClick: vi.fn(),
            onVoteHideClick: vi.fn(),
        })
    )
    expect(html).toContain('Hello')
})
