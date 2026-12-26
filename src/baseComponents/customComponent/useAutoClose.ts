import { type RefObject, useEffect, useRef } from 'react'

/**
 * Closes a message after `delay` ms, on Escape or on a press outside of it.
 * The delay stops while the pointer or the focus is on the message, or while
 * the window is in the background; half of it runs again after.
 */
export const useAutoClose = (
    ref: RefObject<HTMLElement | null>,
    onClose: (() => void) | undefined,
    delay: number
) => {
    const latestOnClose = useRef(onClose)
    useEffect(() => {
        latestOnClose.current = onClose
    })

    useEffect(() => {
        const element = ref.current
        if (!element) {
            return
        }
        const listeners = new AbortController()
        const { signal } = listeners
        const close = () => latestOnClose.current?.()

        let timer = setTimeout(close, delay)
        const pause = () => clearTimeout(timer)
        const resume = () => {
            clearTimeout(timer)
            timer = setTimeout(close, delay / 2)
        }
        element.addEventListener('mouseenter', pause, { signal })
        element.addEventListener('mouseleave', resume, { signal })
        element.addEventListener('focusin', pause, { signal })
        element.addEventListener('focusout', resume, { signal })
        window.addEventListener('blur', pause, { signal })
        window.addEventListener('focus', resume, { signal })
        document.addEventListener(
            'keydown',
            (event) => {
                if (event.key === 'Escape') {
                    close()
                }
            },
            { signal }
        )
        // Not on click, which comes after: it may show the next message. There is
        // no pointerup at the end of a scroll.
        document.addEventListener(
            'pointerup',
            (event) => {
                const isMainButton = event.button === 0
                if (isMainButton && !event.composedPath().includes(element)) {
                    close()
                }
            },
            { signal }
        )

        return () => {
            clearTimeout(timer)
            listeners.abort()
        }
    }, [ref, delay])
}
