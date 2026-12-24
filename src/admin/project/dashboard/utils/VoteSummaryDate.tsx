import { useTranslation } from 'react-i18next'
import { DateTime } from 'luxon'
import Typography from '@mui/material/Typography'
import { useAppSelector } from '../../../../store'
import {
    getVoteSummaryErrorSelector,
    getVoteSummarySelector,
    isVoteSummaryLoadingSelector,
} from '../dashboardSelectors'
import { RetryVoteSummaryButton } from './RetryVoteSummaryButton.tsx'

export const VoteSummaryDate = () => {
    const { t } = useTranslation()
    const voteSummary = useAppSelector(getVoteSummarySelector)
    const error = useAppSelector(getVoteSummaryErrorSelector)
    const isLoading = useAppSelector(isVoteSummaryLoadingSelector)

    if (!voteSummary) {
        return null
    }

    const date = DateTime.fromMillis(voteSummary.computedAt).toLocaleString(
        DateTime.DATETIME_MED
    )

    return (
        <Typography
            variant="body2"
            color="textSecondary"
            role="status"
            sx={{ mt: 2 }}
        >
            {t(
                isLoading
                    ? 'dashboard.voteSummaryRefreshing'
                    : error
                      ? 'dashboard.voteSummaryRefreshError'
                      : 'dashboard.voteSummaryDate',
                { date }
            )}
            {error && <RetryVoteSummaryButton />}
        </Typography>
    )
}
