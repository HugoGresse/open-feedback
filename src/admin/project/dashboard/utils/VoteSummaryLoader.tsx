import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { LoaderMatchParent } from '../../../../baseComponents/customComponent/LoaderMatchParent.tsx'
import { useAppSelector } from '../../../../store'
import {
    getVoteSummaryErrorSelector,
    getVoteSummarySelector,
} from '../dashboardSelectors'
import { RetryVoteSummaryButton } from './RetryVoteSummaryButton.tsx'

/** Displays the children once the summary of the votes is loaded. */
export const VoteSummaryLoader = ({ children }: { children: ReactNode }) => {
    const { t } = useTranslation()
    const voteSummary = useAppSelector(getVoteSummarySelector)
    const error = useAppSelector(getVoteSummaryErrorSelector)

    if (voteSummary) {
        return children
    }
    if (error) {
        return (
            <Box role="alert" sx={{ textAlign: 'center', py: 6 }}>
                <Typography variant="body1">
                    {t('dashboard.voteSummaryError')}
                </Typography>
                <RetryVoteSummaryButton />
            </Box>
        )
    }
    return <LoaderMatchParent height={300} />
}
