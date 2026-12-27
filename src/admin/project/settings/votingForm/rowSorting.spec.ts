import type { ClientRect, UniqueIdentifier } from '@dnd-kit/core'
import { describe, expect, it, vi } from 'vitest'
import { rowCollision, rowKeyboardCoordinates } from './rowSorting'

const CHIP = 73
const SCALE = 525

const createRect = (top: number, height: number): ClientRect => ({
    top,
    height,
    bottom: top + height,
    left: 0,
    right: 900,
    width: 900,
})

/** Rows one under the other, in the order they are given. */
const createRows = (heights: Record<string, number>) => {
    let top = 100
    return new Map<UniqueIdentifier, ClientRect>(
        Object.entries(heights).map(([id, height]) => {
            const rect = createRect(top, height)
            top += height
            return [id, rect]
        })
    )
}

type Rows = ReturnType<typeof createRows>

const getRect = (rows: Rows, id: string) => rows.get(id) as ClientRect

const getOver = (rows: Rows, activeId: string, collisionRect: ClientRect) =>
    rowCollision({
        active: { id: activeId },
        collisionRect,
        droppableRects: rows,
    } as Parameters<typeof rowCollision>[0])[0]?.id

/** The row under the dragged one, after it moved that far. */
const drag = (rows: Rows, activeId: string, distance: number) => {
    const { top, height } = getRect(rows, activeId)
    return getOver(rows, activeId, createRect(top + distance, height))
}

/** The row under the dragged one, after each key. */
const press = (rows: Rows, activeId: string, keys: string[]) => {
    let collisionRect = getRect(rows, activeId)
    return keys.map((code) => {
        const coordinates = rowKeyboardCoordinates(
            { code, preventDefault: vi.fn() } as unknown as KeyboardEvent,
            {
                active: activeId,
                context: { collisionRect, droppableRects: rows },
            } as unknown as Parameters<typeof rowKeyboardCoordinates>[1]
        )
        if (coordinates) {
            collisionRect = createRect(coordinates.y, collisionRect.height)
        }
        return getOver(rows, activeId, collisionRect)
    })
}

describe('rowCollision', () => {
    const rows = createRows({
        first: CHIP,
        second: CHIP,
        scale: SCALE,
        third: CHIP,
        fourth: CHIP,
    })

    it('leaves the row where it is before it reaches another one', () => {
        expect(drag(rows, 'scale', 0)).toBe('scale')
        expect(drag(rows, 'scale', 30)).toBe('scale')
        expect(drag(rows, 'scale', -30)).toBe('scale')
    })

    it('swaps a tall row with a short one after half of the short one', () => {
        expect(drag(rows, 'scale', 40)).toBe('third')
        expect(drag(rows, 'scale', 120)).toBe('fourth')
        expect(drag(rows, 'scale', -40)).toBe('second')
        expect(drag(rows, 'scale', -120)).toBe('first')
    })

    it('swaps a short row with a tall one after half of the tall one', () => {
        expect(drag(rows, 'second', 250)).toBe('second')
        expect(drag(rows, 'second', 270)).toBe('scale')
        expect(drag(rows, 'third', -250)).toBe('third')
        expect(drag(rows, 'third', -270)).toBe('scale')
    })

    it('takes the first or the last row when it is dragged out of the list', () => {
        expect(drag(rows, 'scale', -2000)).toBe('first')
        expect(drag(rows, 'scale', 2000)).toBe('fourth')
    })

    it('goes by the position of the rows, not by the order they were added', () => {
        const movedRows = new Map([...rows].reverse())

        expect(drag(movedRows, 'scale', 40)).toBe('third')
        expect(drag(movedRows, 'scale', -120)).toBe('first')
    })
})

describe('rowKeyboardCoordinates', () => {
    const rows = createRows({
        first: CHIP,
        scale: SCALE,
        second: CHIP,
        third: CHIP,
        otherScale: SCALE,
        fourth: CHIP,
    })
    const up = 'ArrowUp'
    const down = 'ArrowDown'

    it('moves a tall row by one row for each key', () => {
        expect(press(rows, 'scale', [down, down, down, down])).toEqual([
            'second',
            'third',
            'otherScale',
            'fourth',
        ])
        expect(press(rows, 'otherScale', [up, up, up, up])).toEqual([
            'third',
            'second',
            'scale',
            'first',
        ])
    })

    it('moves a short row by one row for each key', () => {
        expect(press(rows, 'first', [down, down, down, down, down])).toEqual([
            'scale',
            'second',
            'third',
            'otherScale',
            'fourth',
        ])
    })

    it('goes back to where the row was, and past it', () => {
        expect(press(rows, 'second', [down, down, up, up, up, up])).toEqual([
            'third',
            'otherScale',
            'third',
            'second',
            'scale',
            'first',
        ])
    })

    it('stops at both ends of the list', () => {
        expect(press(rows, 'first', [up])).toEqual(['first'])
        expect(press(rows, 'fourth', [down])).toEqual(['fourth'])
    })

    it('leaves the other keys alone', () => {
        expect(press(rows, 'second', ['ArrowRight', 'KeyA'])).toEqual([
            'second',
            'second',
        ])
    })
})
