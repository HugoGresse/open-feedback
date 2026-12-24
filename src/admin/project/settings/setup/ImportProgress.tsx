import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import { useTranslation } from 'react-i18next'
import type { ImportSummary } from '../../core/actions/importEventData'

const STALLED_AFTER_MS = 10_000

interface ImportProgressProps {
    saved: ImportSummary
    onStalled: () => void
}

/** Firestore waits for the connection without an error: say so after a while. */
export const ImportProgress = ({ saved, onStalled }: ImportProgressProps) => {
    const { t } = useTranslation()
    const [stalledAt, setStalledAt] = useState<ImportSummary | null>(null)

    useEffect(() => {
        const timer = setTimeout(() => {
            setStalledAt(saved)
            onStalled()
        }, STALLED_AFTER_MS)
        return () => clearTimeout(timer)
    }, [saved])

    const isStalled = stalledAt === saved
    return (
        <Alert
            severity={isStalled ? 'warning' : 'info'}
            sx={{ whiteSpace: 'pre-line', marginTop: 2 }}
        >
            {t('settingsSetup.eventImport.progress', {
                talks: saved.talkCount,
                speakers: saved.speakerCount,
            })}
            {isStalled && `\n${t('settingsSetup.eventImport.stalled')}`}
        </Alert>
    )
}
