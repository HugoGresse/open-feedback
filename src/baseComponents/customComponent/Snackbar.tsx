import { type ReactNode, useEffect, useRef } from 'react'
import { Button, IconButton } from '../ui/Button.tsx'
import { CloseIcon } from '../ui/Icon.tsx'
import { Text } from '../ui/Text.tsx'
import { useAutoClose } from './useAutoClose'
import styles from './Snackbar.module.css'

const AUTO_CLOSE_DELAY_MS = 6000

interface SnackbarProps {
    text: ReactNode
    actionText?: ReactNode
    actionCallback?: () => void
    closeCallback?: () => void
}

export const Snackbar = ({
    text,
    actionText,
    actionCallback,
    closeCallback,
}: SnackbarProps) => {
    const ref = useRef<HTMLDivElement>(null)
    const popoverRef = useRef<HTMLDivElement>(null)
    useAutoClose(ref, closeCallback, AUTO_CLOSE_DELAY_MS)

    useEffect(() => {
        const popover = popoverRef.current
        // Not in every browser: the message is then under an open dialog
        if (popover && 'showPopover' in popover) {
            popover.showPopover()
            return () => popover.hidePopover()
        }
    }, [])

    return (
        // A popover to be above a modal <dialog>, whatever its z-index
        <div ref={popoverRef} popover="manual" className={styles.position}>
            {/* An alert is an assertive live region */}
            <div ref={ref} className={styles.snackbar} role="alert">
                <Text
                    variant="body2"
                    color="inherit"
                    className={styles.message}
                >
                    {text}
                </Text>
                {actionText && (
                    <div className={styles.actions}>
                        <Button
                            color="secondary"
                            className={styles.action}
                            onClick={actionCallback}
                        >
                            {actionText}
                        </Button>
                        <IconButton aria-label="Close" onClick={closeCallback}>
                            <CloseIcon />
                        </IconButton>
                    </div>
                )}
            </div>
        </div>
    )
}
