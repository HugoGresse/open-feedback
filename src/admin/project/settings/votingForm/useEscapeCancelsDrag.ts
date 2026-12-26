import { useEffect } from 'react'

/**
 * dnd-kit cancels a drag on Escape, with a listener on the document. A MUI
 * Modal around the list gets the key first: it closes, and dnd-kit never sees
 * the key. While dragging, Escape goes straight to the document instead.
 *
 * The repeated keydowns of a held key are stopped too: once the first one
 * canceled the drag, the next one would close the Modal.
 *
 * On the document and not on the list: the focus may be outside of the list,
 * Safari does not give it to a pressed button.
 */
export const useEscapeCancelsDrag = (isDragging: boolean) => {
    useEffect(() => {
        const sendEscapeToDocument = (event: KeyboardEvent) => {
            // The document is the target of the event sent below
            if (event.key !== 'Escape' || event.target === document) {
                return
            }
            if (isDragging || event.repeat) {
                event.stopPropagation()
            }
            if (isDragging) {
                const isDefaultKept = document.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        code: 'Escape',
                        cancelable: true,
                    })
                )
                if (!isDefaultKept) {
                    event.preventDefault()
                }
            }
        }

        document.addEventListener('keydown', sendEscapeToDocument, true)
        return () => {
            document.removeEventListener('keydown', sendEscapeToDocument, true)
        }
    }, [isDragging])
}
