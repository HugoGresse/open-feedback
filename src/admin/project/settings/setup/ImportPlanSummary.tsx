import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { ImportPlan } from '../../core/actions/importPlan'

export const ImportPlanSummary = ({ plan }: { plan: ImportPlan }) => {
    const { t } = useTranslation()
    const warnings = [
        plan.talksWithFormerVotes > 0 &&
            t('settingsSetup.eventImport.formerVotes', {
                total: plan.talksWithFormerVotes,
            }),
        plan.missingSpeakers > 0 &&
            t('settingsSetup.eventImport.missingSpeakers', {
                total: plan.missingSpeakers,
            }),
        plan.speakersWithoutPhoto &&
            t('settingsSetup.eventImport.withoutPhoto'),
    ].filter(Boolean)

    return (
        <>
            <Typography>
                {t('settingsSetup.eventImport.confirmIntro')}
            </Typography>
            <Box component="ul" sx={{ marginY: 1 }}>
                <Typography component="li">
                    {t('settingsSetup.eventImport.talks', { ...plan.talks })}
                </Typography>
                <Typography component="li">
                    {t('settingsSetup.eventImport.speakers', {
                        ...plan.speakers,
                    })}
                </Typography>
            </Box>
            <Alert severity="info">
                {t('settingsSetup.eventImport.keepsData')}
            </Alert>
            {warnings.length > 0 && (
                <Alert
                    severity="warning"
                    sx={{ whiteSpace: 'pre-line', marginTop: 2 }}
                >
                    {warnings.join('\n')}
                </Alert>
            )}
        </>
    )
}
