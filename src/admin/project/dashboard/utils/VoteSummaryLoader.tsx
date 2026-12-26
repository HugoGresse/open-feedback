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

export interface VoteSummaryLoaderProps {
    children: ReactNode
    /** Only one of the cards announces the error and offers to retry. */
    withRetry?: boolean
}

/** Displays the children once the summary of the votes is loaded. */
export const VoteSummaryLoader = ({
    children,
    withRetry = false,
}: VoteSummaryLoaderProps) => {
    const { t } = useTranslation()
    const voteSummary = useAppSelector(getVoteSummarySelector)
    const error = useAppSelector(getVoteSummaryErrorSelector)

    if (voteSummary) {
        return children
    }
    if (error) {
        return (
            <Box
                role={withRetry ? 'alert' : undefined}
                sx={{ textAlign: 'center', py: 6 }}
            >
                <Typography variant="body1">
                    {t('dashboard.voteSummaryError')}
                </Typography>
                {withRetry && <RetryVoteSummaryButton />}
            </Box>
        )
    }
    return <LoaderMatchParent height={300} />
}
