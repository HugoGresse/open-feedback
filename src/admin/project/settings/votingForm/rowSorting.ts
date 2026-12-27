import {
    type ClientRect,
    type CollisionDetection,
    KeyboardCode,
    type KeyboardCoordinateGetter,
    type UniqueIdentifier,
} from '@dnd-kit/core'

type RowRects = Map<UniqueIdentifier, ClientRect>

const getRows = (rects: RowRects) =>
    [...rects]
        .map(([id, rect]) => ({ id, rect }))
        .sort((a, b) => a.rect.top - b.rect.top)

const getMiddle = ({ top, height }: ClientRect) => top + height / 2

/**
 * The row whose place the dragged one takes: the last one it passed, once its
 * edge reached the middle of that row. Its own row when it passed none.
 */
const getPassedRowId = (
    activeId: UniqueIdentifier,
    draggedRect: ClientRect,
    rects: RowRects
) => {
    const activeRect = rects.get(activeId)
    if (!activeRect) {
        return undefined
    }
    const rows = getRows(rects)
    const isGoingDown = draggedRect.top > activeRect.top
    const passedRow = isGoingDown
        ? rows.findLast(
              ({ rect }) =>
                  rect.top > activeRect.top &&
                  getMiddle(rect) < draggedRect.bottom
          )
        : rows.find(
              ({ rect }) =>
                  rect.top < activeRect.top && getMiddle(rect) > draggedRect.top
          )
    return passedRow?.id ?? activeId
}

/**
 * For rows of different heights. With `closestCenter`, a scale, 7 times as tall
 * as a chip, has to be dragged far past a chip before they swap.
 */
export const rowCollision: CollisionDetection = ({
    active,
    collisionRect,
    droppableRects,
}) => {
    const id = getPassedRowId(active.id, collisionRect, droppableRects)
    return id === undefined ? [] : [{ id }]
}

const STEPS: Record<string, number> = {
    [KeyboardCode.Up]: -1,
    [KeyboardCode.Down]: 1,
}

/**
 * One row up or down for each key. `sortableKeyboardCoordinates` goes to the
 * closest row instead, which can be the previous one when heights differ.
 */
export const rowKeyboardCoordinates: KeyboardCoordinateGetter = (
    event,
    { active, context: { collisionRect, droppableRects } }
) => {
    const step = STEPS[event.code]
    if (!step || !collisionRect) {
        return undefined
    }
    event.preventDefault()

    const rows = getRows(droppableRects)
    const getIndex = (rowId: UniqueIdentifier | undefined) =>
        rows.findIndex(({ id }) => id === rowId)
    const passedRowId = getPassedRowId(active, collisionRect, droppableRects)
    const index = getIndex(passedRowId) + step
    const rect = rows[index]?.rect
    if (passedRowId === undefined || !rect) {
        return undefined
    }
    return {
        x: rect.left,
        y:
            index > getIndex(active)
                ? rect.bottom - collisionRect.height
                : rect.top,
    }
}
