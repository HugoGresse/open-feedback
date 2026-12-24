import { useState } from 'react'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import UploadIcon from '@mui/icons-material/UploadFile'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '../../../../store'
import { PROJECT_TYPE_OPENFEEDBACK } from '../../../../core/setupType/projectApi'
import { OFCard } from '../../../baseComponents/OFCard.tsx'
import { OFButton } from '../../../baseComponents/button/OFButton.tsx'
import { getSelectedProjectSelector } from '../../core/projectSelectors'
import { ImportEventDataDialog } from './ImportEventDataDialog.tsx'

/** Only for the events whose talks and speakers are stored in OpenFeedback. */
export const ImportEventData = () => {
    const { t } = useTranslation()
    const project = useAppSelector(getSelectedProjectSelector)
    const [isDialogOpen, setDialogOpen] = useState(false)

    if (project?.setupType !== PROJECT_TYPE_OPENFEEDBACK) return null

    return (
        <OFCard style={{ marginTop: 32 }}>
            <CardContent>
                <Typography variant="h5" gutterBottom>
                    {t('settingsSetup.eventImport.title')}
                </Typography>
                <Typography sx={{ marginBottom: 2 }}>
                    {t('settingsSetup.eventImport.description')}
                </Typography>
                <OFButton
                    startIcon={<UploadIcon />}
                    style={{ padding: '6px 16px' }}
                    onClick={() => setDialogOpen(true)}
                >
                    {t('settingsSetup.eventImport.importButton')}
                </OFButton>
                {isDialogOpen && (
                    <ImportEventDataDialog
                        projectId={project.id}
                        onClose={() => setDialogOpen(false)}
                    />
                )}
            </CardContent>
        </OFCard>
    )
}
