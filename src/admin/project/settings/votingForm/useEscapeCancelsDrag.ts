import { useEffect } from 'react'

/**
 * dnd-kit cancels a drag on Escape, with a listener on the document. A MUI
 * Modal around the list gets the key first: it closes, and dnd-kit never sees
 * the key. While dragging, Escape goes straight to the document instead.
 *
 * On the document and not on the list: the focus may be outside of the list,
 * Safari does not give it to a pressed button.
 */
export const useEscapeCancelsDrag = (isDragging: boolean) => {
    useEffect(() => {
        if (!isDragging) {
            return
        }

        const sendEscapeToDocument = (event: KeyboardEvent) => {
            // The document is the target of the event sent below
            if (event.key !== 'Escape' || event.target === document) {
                return
            }
            event.stopPropagation()
            document.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' })
            )
        }

        document.addEventListener('keydown', sendEscapeToDocument, true)
        return () => {
            document.removeEventListener('keydown', sendEscapeToDocument, true)
        }
    }, [isDragging])
}
