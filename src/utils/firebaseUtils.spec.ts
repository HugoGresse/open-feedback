import type { QuerySnapshot } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { requireServerAnswer } from './firebaseUtils'

const snapshot = (empty: boolean, fromCache: boolean) =>
    ({ empty, metadata: { fromCache } }) as QuerySnapshot

describe('requireServerAnswer', () => {
    it.each([
        ['nothing', snapshot(true, true)],
        ['only the unsent changes', snapshot(false, true)],
    ])('refuses a cache that holds %s', (_, answer) => {
        expect(() => requireServerAnswer(answer)).toThrow()
    })

    it.each([
        ['an empty collection', snapshot(true, false)],
        ['documents', snapshot(false, false)],
    ])('accepts %s from the server', (_, answer) => {
        expect(requireServerAnswer(answer)).toBe(answer)
    })
})
