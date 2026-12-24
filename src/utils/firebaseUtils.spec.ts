import type { QuerySnapshot } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { requireServerAnswer } from './firebaseUtils'

const snapshot = (empty: boolean, fromCache: boolean) =>
    ({ empty, metadata: { fromCache } }) as QuerySnapshot

describe('requireServerAnswer', () => {
    it('refuses an empty answer given without connection', () => {
        expect(() => requireServerAnswer(snapshot(true, true))).toThrow()
    })

    it.each([
        ['an empty collection', snapshot(true, false)],
        ['documents from the server', snapshot(false, false)],
        ['documents from the cache', snapshot(false, true)],
    ])('accepts %s', (_, answer) => {
        expect(requireServerAnswer(answer)).toBe(answer)
    })
})
