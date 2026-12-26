import { useEffect, useMemo, useRef, useState, type FC } from 'react'
import QRCodeStyling from 'qr-code-styling'
import { useTranslation } from 'react-i18next'
import { ColorSelector } from './ColorSelector'
import { invertColor } from '../utils/colorUtils'
import { Button } from './ui/Button.tsx'
import { DownloadIcon } from './ui/Icon.tsx'
import { Text } from './ui/Text.tsx'
import styles from './QRCode.module.css'

interface QRCodeProps {
    data: string
    size?: number
    color?: string
    eventColor?: string
    showDownload?: boolean
    downloadFileName?: string
    logo?: string
}

export const QRCode: FC<QRCodeProps> = ({
    data,
    size = 300,
    eventColor = '#000000',
    showDownload = false,
    downloadFileName = 'qr-code',
    logo,
}) => {
    const { t } = useTranslation()
    const ref = useRef<HTMLDivElement>(null)
    const qrCode = useRef<QRCodeStyling>(undefined)
    const [selectedColor, setSelectedColor] = useState<string>('#000000')

    const qrCodeConfig = useMemo(
        () => ({
            width: size,
            height: size,
            data,
            dotsOptions: {
                color: selectedColor,
                type: 'rounded' as const,
            },
            backgroundOptions: {
                color: invertColor(selectedColor, true),
            },
            cornersSquareOptions: {
                color: selectedColor,
                type: 'extra-rounded' as const,
            },
            cornersDotOptions: {
                color: selectedColor,
                type: 'dot' as const,
            },
            image: logo,
            imageOptions: {
                crossOrigin: 'anonymous',
                margin: 5,
            },
        }),
        [size, data, selectedColor, logo]
    )

    const handleDownload = (format: 'png' | 'svg' = 'png') => {
        if (qrCode.current) {
            // Temporarily increase size to 500px for download
            const downloadSize = 500

            const downloadConfig = {
                ...qrCodeConfig,
                width: downloadSize,
                height: downloadSize,
                backgroundOptions: {
                    color: 'transparent',
                },
            }

            qrCode.current.update(downloadConfig)

            qrCode.current
                .download({
                    name: downloadFileName,
                    extension: format,
                })
                .then(() => {
                    if (qrCode.current) {
                        qrCode.current.update(qrCodeConfig)
                    }
                })
        }
    }

    useEffect(() => {
        qrCode.current = new QRCodeStyling(qrCodeConfig)

        if (ref.current) {
            ref.current.innerHTML = ''
            qrCode.current.append(ref.current)
        } else {
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.error('QRCode ref is not found')
        }
    }, [])

    useEffect(() => {
        if (qrCode.current) {
            qrCode.current.update(qrCodeConfig)
        }
    }, [qrCodeConfig])

    return (
        <div className={styles.qrCode}>
            <Text color="inherit" className={styles.data}>
                {data}
            </Text>
            <div ref={ref} />

            <ColorSelector
                selectedColor={selectedColor}
                onColorChange={setSelectedColor}
                eventColor={eventColor}
            />
            {showDownload && (
                <div className={styles.downloads}>
                    <Button
                        variant="contained"
                        icon={<DownloadIcon />}
                        onClick={() => handleDownload('png')}
                    >
                        {t('qrCode.downloadPng')}
                    </Button>
                    <Button
                        variant="contained"
                        icon={<DownloadIcon />}
                        onClick={() => handleDownload('svg')}
                    >
                        {t('qrCode.downloadSvg')}
                    </Button>
                </div>
            )}
        </div>
    )
}
