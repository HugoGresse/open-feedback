import { type ComponentType, useState } from 'react'
import FlagIcon from '@mui/icons-material/OutlinedFlag'
import IconButton from '@mui/material/IconButton'
import { useTranslation } from 'react-i18next'
import { Snackbar } from '../../../../baseComponents/customComponent/Snackbar.tsx'
import { useAppSelector } from '../../../../store'
import { loadOnce } from '../../../../utils/loadOnce'
import { getProjectIdSelector } from '../../../project/projectSelectors'
import type { ReportCommentDialogProps } from './ReportCommentDialog.tsx'

const loadDialog = loadOnce(() => import('./ReportCommentDialog.tsx'))

interface ReportCommentButtonProps {
    voteId: string
    /** Id of the element with the comment text. */
    describedBy: string
}

export const ReportCommentButton = ({
    voteId,
    describedBy,
}: ReportCommentButtonProps) => {
    const { t } = useTranslation()
    const projectId = useAppSelector(getProjectIdSelector)
    const [Dialog, setDialog] =
        useState<ComponentType<ReportCommentDialogProps> | null>(null)
    const [isOpen, setOpen] = useState(false)
    const [hasLoadError, setLoadError] = useState(false)

    const openDialog = async () => {
        setLoadError(false)
        try {
            const { ReportCommentDialog } = await loadDialog()
            setDialog(() => ReportCommentDialog)
            setOpen(true)
        } catch {
            setLoadError(true)
        }
    }

    return (
        <>
            <IconButton
                size="small"
                aria-label={t('comment.report')}
                title={t('comment.report')}
                aria-describedby={describedBy}
                aria-haspopup="dialog"
                onClick={openDialog}
                sx={{ color: 'textDimmed' }}
            >
                <FlagIcon fontSize="small" />
            </IconButton>
            {Dialog && projectId && (
                <Dialog
                    open={isOpen}
                    onClose={() => setOpen(false)}
                    projectId={projectId}
                    voteId={voteId}
                />
            )}
            {hasLoadError && (
                <Snackbar
                    text={t('comment.reportFailed')}
                    closeCallback={() => setLoadError(false)}
                />
            )}
        </>
    )
}
