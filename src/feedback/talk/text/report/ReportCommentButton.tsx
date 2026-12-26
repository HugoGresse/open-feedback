import FlagIcon from '@mui/icons-material/OutlinedFlag'
import IconButton from '@mui/material/IconButton'
import { useTranslation } from 'react-i18next'

interface ReportCommentButtonProps {
    onClick: () => void
    /** Id of the element with the comment text. */
    describedBy: string
}

export const ReportCommentButton = ({
    onClick,
    describedBy,
}: ReportCommentButtonProps) => {
    const { t } = useTranslation()

    return (
        <IconButton
            size="small"
            aria-label={t('comment.report')}
            title={t('comment.report')}
            aria-describedby={describedBy}
            aria-haspopup="dialog"
            onClick={onClick}
            sx={{ color: 'textDimmed' }}
        >
            <FlagIcon fontSize="small" />
        </IconButton>
    )
}
