import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import { useAppDispatch } from '../../../../store'
import { getVoteSummary } from '../voteSummaryActions'

export const RetryVoteSummaryButton = () => {
    const { t } = useTranslation()
    const dispatch = useAppDispatch()

    return (
        <Button size="small" onClick={() => dispatch(getVoteSummary())}>
            {t('common.retry')}
        </Button>
    )
}
