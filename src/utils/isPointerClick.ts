interface Click {
    detail: number
    buttons: number
    nativeEvent: { type: string; pointerType?: string }
}

/**
 * True for the click of a mouse or a finger, false for the one of a key or a
 * screen reader. A key has no click count. A screen reader has one, but with the
 * button still pressed in Chrome, and without a pointer in Firefox.
 */
export const isPointerClick = ({
    detail,
    buttons,
    nativeEvent: { pointerType },
}: Click): boolean => detail > 0 && buttons === 0 && pointerType !== ''
