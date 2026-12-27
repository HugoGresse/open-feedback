import { describe, expect, it } from 'vitest'
import { isPointerClick } from './isPointerClick'

const clickOf = (pointerType?: string) => ({
    detail: 1,
    buttons: 0,
    nativeEvent: { type: 'click', pointerType },
})

describe('isPointerClick', () => {
    it('is true for a mouse or a finger', () => {
        expect(isPointerClick(clickOf('mouse'))).toBe(true)
        expect(isPointerClick(clickOf('touch'))).toBe(true)
        // A browser whose clicks are not pointer events
        expect(isPointerClick(clickOf(undefined))).toBe(true)
    })

    it('is false for a key or a screen reader', () => {
        expect(isPointerClick({ ...clickOf(''), detail: 0 })).toBe(false)
        expect(isPointerClick(clickOf(''))).toBe(false)
        expect(isPointerClick({ ...clickOf('mouse'), buttons: 1 })).toBe(false)
    })
})
