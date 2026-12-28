import type { RefObject } from 'react'

/**
 * On the control of a list item that takes the focus when the item next to it
 * is removed. Without one, the item itself takes it. Enter may be pressed twice,
 * or held: not on a control that removes or drags, nor on a text field, which
 * opens the keyboard of a phone.
 */
export const FOCUS_AFTER_REMOVAL = { 'data-focus-after-removal': true }

const getControl = (item: Element) =>
    item.querySelector<HTMLElement>('[data-focus-after-removal]')

/**
 * Moves the focus only if nothing else took it: it is then on what contains the
 * target, the body or the window that keeps the focus inside.
 */
export const takeLostFocus = (target: HTMLElement | null | undefined) => {
    const { activeElement } = document
    if (target && (!activeElement || activeElement.contains(target))) {
        target.focus()
    }
}

/**
 * Removing an item of a list removes its focused button too: the browser then
 * sends the focus to the top of the page. To call before the removal, with a
 * control of the item. Once the item is gone, the returned function moves the
 * focus to the item that took its place, or to the one before it.
 *
 * It does nothing if the item is still there, or if the focus is elsewhere.
 */
export const prepareFocusAfterRemoval = (
    control: Element | null,
    /** Takes the focus when the list is empty. */
    emptyListFocusRef?: RefObject<HTMLElement | null>
) => {
    const item = control?.closest('li')
    const items = Array.from(item?.parentElement?.children ?? [])
    const index = item ? items.indexOf(item) : -1
    const neighbors = [
        ...items.slice(index + 1),
        ...items.slice(0, Math.max(index, 0)).reverse(),
    ]
    // Safari does not give the focus to a clicked button: nothing to keep
    const hasFocus = document.activeElement !== document.body

    return () => {
        if (!item || item.isConnected || !hasFocus) {
            return
        }
        const remaining = neighbors.filter(({ isConnected }) => isConnected)
        const target = remaining.map(getControl).find((control) => !!control)
        if (target) {
            takeLostFocus(target)
        } else if (remaining[0] instanceof HTMLElement) {
            remaining[0].tabIndex = -1
            takeLostFocus(remaining[0])
        } else {
            takeLostFocus(emptyListFocusRef?.current)
        }
    }
}
