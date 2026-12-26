import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import { useAppDispatch, useAppSelector } from '../../../../store'
import { isVoteSummaryLoadingSelector } from '../dashboardSelectors'
import { getVoteSummary } from '../voteSummaryActions'

export const RetryVoteSummaryButton = () => {
    const { t } = useTranslation()
    const dispatch = useAppDispatch()
    const isLoading = useAppSelector(isVoteSummaryLoadingSelector)

    // Not disabled while loading: it would lose the keyboard focus
    return (
        <Button
            size="small"
            aria-busy={isLoading}
            startIcon={isLoading && <CircularProgress size={14} />}
            onClick={() => !isLoading && dispatch(getVoteSummary())}
        >
            {t('common.retry')}
        </Button>
    )
}
