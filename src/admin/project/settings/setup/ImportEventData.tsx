import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import UploadIcon from '@mui/icons-material/UploadFile'
import { useTranslation } from 'react-i18next'
import { OFCard } from '../../../baseComponents/OFCard.tsx'
import { OFButton } from '../../../baseComponents/button/OFButton.tsx'
import { useEventDataImport } from '../../eventImport/useEventDataImport.tsx'

export const ImportEventData = () => {
    const { t } = useTranslation()
    const { openImport, importDialog } = useEventDataImport()

    if (!openImport) return null

    return (
        <OFCard style={{ marginTop: 32 }}>
            <CardContent>
                <Typography variant="h5" component="h2" gutterBottom>
                    {t('settingsSetup.eventImport.title')}
                </Typography>
                <Typography sx={{ marginBottom: 2 }}>
                    {t('settingsSetup.eventImport.description')}
                </Typography>
                <OFButton
                    startIcon={<UploadIcon />}
                    style={{ padding: '6px 16px' }}
                    onClick={openImport}
                >
                    {t('settingsSetup.eventImport.importButton')}
                </OFButton>
                {importDialog}
            </CardContent>
        </OFCard>
    )
}
