import { Timestamp } from 'firebase/firestore'
import { expect, test } from 'vitest'
import { type CommentModeration, isCommentShown } from './isCommentShown'

const before = Timestamp.fromMillis(1000)
const after = Timestamp.fromMillis(2000)

test.each<[string, CommentModeration, boolean]>([
    ['never moderated', { status: 'active' }, true],
    ['hidden', { status: 'hidden', hiddenAt: before }, false],
    [
        'shown again',
        { status: 'active', hiddenAt: before, unhiddenAt: after },
        true,
    ],
    [
        'hidden again, then sent as active by its author',
        { status: 'active', hiddenAt: after, unhiddenAt: before },
        false,
    ],
    [
        'hidden, then sent as active by its author',
        { status: 'active', hiddenAt: after },
        false,
    ],
    ['deleted', { status: 'deleted' }, false],
])('a comment %s', (_, comment, expected) => {
    expect(isCommentShown(comment)).toBe(expected)
})
