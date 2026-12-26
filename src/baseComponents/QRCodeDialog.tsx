import { type CSSProperties, lazy, Suspense, type FC } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './ui/Button.tsx'
import { Dialog } from './ui/Dialog.tsx'
import { Spinner } from './ui/Loader.tsx'
import styles from './QRCodeDialog.module.css'

const QRCode = lazy(() =>
    import('./QRCode').then((module) => ({ default: module.QRCode }))
)

const withHash = (color: string) =>
    color.startsWith('#') ? color : `#${color}`

interface QRCodeDialogProps {
    open: boolean
    onClose: () => void
    value: string
    eventColor?: string
    title?: string
    size?: number
    fileName?: string
    logo?: string
    /** Where to set the `--of-*` variables, outside of the feedback app. */
    style?: CSSProperties
}

export const QRCodeDialog: FC<QRCodeDialogProps> = ({
    open,
    onClose,
    value,
    eventColor = '#000000',
    title = 'QR Code',
    fileName = 'qr-code',
    size = 300,
    logo,
    style,
}) => {
    const { t } = useTranslation()

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={title}
            style={style}
            actions={
                <Button color="inherit" onClick={onClose}>
                    {t('qrCode.close')}
                </Button>
            }
        >
            <div className={styles.content} style={{ minHeight: size }}>
                <Suspense fallback={<Spinner label={t('common.loading')} />}>
                    <QRCode
                        data={value}
                        size={size}
                        eventColor={
                            eventColor ? withHash(eventColor) : undefined
                        }
                        showDownload
                        downloadFileName={fileName}
                        logo={logo}
                    />
                </Suspense>
            </div>
        </Dialog>
    )
}
