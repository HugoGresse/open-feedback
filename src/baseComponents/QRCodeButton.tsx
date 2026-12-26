import { useEffect, useState, type FC } from 'react'
import { QRCodeDialog } from './QRCodeDialog'
import { classNames } from '../utils/classNames'
import { IconButton } from './ui/Button.tsx'
import { QrCodeIcon } from './ui/Icon.tsx'
import styles from './QRCodeButton.module.css'

interface QRCodeButtonProps {
    url: string
    title?: string
    tooltipTitle?: string
    fileName?: string
    logo?: string
    eventColor?: string
}

export const QRCodeButton: FC<QRCodeButtonProps> = ({
    url,
    title = 'QR Code',
    tooltipTitle = 'Show QR Code',
    fileName = 'qr-code',
    logo,
    eventColor,
}) => {
    const [dialogOpen, setDialogOpen] = useState(false)
    const [isTooltipDismissed, setIsTooltipDismissed] = useState(false)
    const allowTooltip = () => setIsTooltipDismissed(false)

    useEffect(() => {
        const dismissTooltip = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsTooltipDismissed(true)
            }
        }
        document.addEventListener('keydown', dismissTooltip)
        return () => document.removeEventListener('keydown', dismissTooltip)
    }, [])

    return (
        <>
            <span
                className={classNames(
                    styles.container,
                    isTooltipDismissed && styles.dismissed
                )}
                onMouseEnter={allowTooltip}
                onFocus={allowTooltip}
            >
                <IconButton
                    className={styles.button}
                    onClick={() => setDialogOpen(true)}
                    aria-label={tooltipTitle}
                >
                    <QrCodeIcon />
                </IconButton>
                {/* The name of the button already says it */}
                <span className={styles.tooltip} aria-hidden="true">
                    {tooltipTitle}
                </span>
            </span>

            <QRCodeDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                value={url}
                title={title}
                fileName={fileName}
                logo={logo}
                eventColor={eventColor}
            />
        </>
    )
}
