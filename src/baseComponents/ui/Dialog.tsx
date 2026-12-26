import {
    type CSSProperties,
    type MouseEvent,
    type ReactNode,
    useEffect,
    useEffectEvent,
    useId,
    useRef,
    useState,
} from 'react'
import { classNames } from '../../utils/classNames'
import { Text } from './Text.tsx'
import styles from './Dialog.module.css'

/** Keeps the page behind from scrolling, without a shift where the scrollbar was. */
const lockPageScroll = () => {
    const { style } = document.body
    const { overflow, paddingRight } = style
    const scrollbarWidth =
        window.innerWidth - document.documentElement.clientWidth
    style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
        style.paddingRight = `${scrollbarWidth}px`
    }
    return () => {
        style.overflow = overflow
        style.paddingRight = paddingRight
    }
}

interface DialogProps {
    open: boolean
    onClose: () => void
    /** Once it is off the screen. */
    onClosed?: () => void
    title: ReactNode
    children?: ReactNode
    actions?: ReactNode
    /** Small: as wide as its content, for a short message. */
    size?: 'small' | 'medium'
    /** Id of the element that describes the dialog. */
    describedBy?: string
    /** Where to set the `--of-*` variables, outside of FeedbackTheme. */
    style?: CSSProperties
}

/**
 * A modal <dialog>: the browser keeps the focus inside, closes it with Escape
 * and gives the focus back.
 */
export const Dialog = ({
    open,
    onClose,
    onClosed,
    title,
    children,
    actions,
    size = 'medium',
    describedBy,
    style,
}: DialogProps) => {
    const titleId = useId()
    const ref = useRef<HTMLDialogElement>(null)
    const paperRef = useRef<HTMLDivElement>(null)
    // Text selected from the dialog to the backdrop ends with a click there
    const pressedOnBackdrop = useRef(false)
    // The content stays while the dialog fades out
    const [hasContent, setHasContent] = useState(open)
    if (open && !hasContent) {
        setHasContent(true)
    }

    const afterClosing = useEffectEvent(async (dialog: HTMLDialogElement) => {
        // None in a browser that can't animate the way out
        const animations = dialog.getAnimations()
        await Promise.allSettled(animations.map(({ finished }) => finished))
        // Neither opened again nor removed in the meantime
        if (!dialog.open && ref.current) {
            setHasContent(false)
            onClosed?.()
        }
    })

    useEffect(() => {
        const dialog = ref.current
        if (!open || !dialog) {
            return
        }
        if (typeof dialog.showModal !== 'function') {
            // Before Safari 15.4: not modal, but it shows
            dialog.setAttribute('open', '')
            return () => {
                dialog.removeAttribute('open')
                afterClosing(dialog)
            }
        }
        dialog.showModal()
        // Not on the first button, which would be the one to close it
        paperRef.current?.focus()
        const unlockPageScroll = lockPageScroll()
        return () => {
            unlockPageScroll()
            dialog.close()
            afterClosing(dialog)
        }
    }, [open])

    // On every render: the button with the focus may be gone, once used
    useEffect(() => {
        if (open && document.activeElement === document.body) {
            paperRef.current?.focus()
        }
    })

    const isBackdrop = (event: MouseEvent) => event.target === ref.current

    return (
        <dialog
            ref={ref}
            className={classNames(
                styles.dialog,
                size === 'small' && styles.small
            )}
            style={style}
            aria-labelledby={titleId}
            aria-describedby={describedBy}
            onClose={() => {
                // Also fired after a close asked by the parent
                if (open && !ref.current?.open) {
                    onClose()
                }
            }}
            onKeyDown={(event) => {
                // Only for the dialog, not for a message shown with it
                if (event.key === 'Escape') {
                    event.stopPropagation()
                }
            }}
            onMouseDown={(event) => {
                pressedOnBackdrop.current = isBackdrop(event)
            }}
            onClick={(event) => {
                if (pressedOnBackdrop.current && isBackdrop(event)) {
                    onClose()
                }
            }}
        >
            {hasContent && (
                <div ref={paperRef} className={styles.paper} tabIndex={-1}>
                    <Text
                        id={titleId}
                        variant="h6"
                        as="h2"
                        color="inherit"
                        className={styles.title}
                    >
                        {title}
                    </Text>
                    <div className={styles.content}>{children}</div>
                    {actions && <div className={styles.actions}>{actions}</div>}
                </div>
            )}
        </dialog>
    )
}
