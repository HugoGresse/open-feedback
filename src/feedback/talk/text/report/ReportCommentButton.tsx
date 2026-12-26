import { useTranslation } from 'react-i18next'
import { IconButton } from '../../../../baseComponents/ui/Button.tsx'
import { FlagIcon } from '../../../../baseComponents/ui/Icon.tsx'
import styles from './ReportCommentButton.module.css'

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
            className={styles.button}
            aria-label={t('comment.report')}
            title={t('comment.report')}
            aria-describedby={describedBy}
            aria-haspopup="dialog"
            onClick={onClick}
        >
            <FlagIcon />
        </IconButton>
    )
}
