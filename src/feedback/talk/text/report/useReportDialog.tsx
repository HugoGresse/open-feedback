import { type ComponentType, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Snackbar } from '../../../../baseComponents/customComponent/Snackbar.tsx'
import { useAppSelector } from '../../../../store'
import { loadOnce } from '../../../../utils/loadOnce'
import { getProjectIdSelector } from '../../../project/projectSelectors'
import { getSelectedTalkIdSelector } from '../../core/talkSelectors'
import type { ReportCommentDialogProps } from './ReportCommentDialog.tsx'

const loadDialog = loadOnce(() => import('./ReportCommentDialog.tsx'))

/**
 * One dialog for the whole list of comments: the items of the list change
 * comment, or go away, when the votes are updated live.
 */
export const useReportDialog = () => {
    const { t } = useTranslation()
    const projectId = useAppSelector(getProjectIdSelector)
    const talkId = useAppSelector(getSelectedTalkIdSelector)
    const [Dialog, setDialog] =
        useState<ComponentType<ReportCommentDialogProps> | null>(null)
    const [voteId, setVoteId] = useState<string | null>(null)
    const [isOpen, setOpen] = useState(false)
    const [hasLoadError, setLoadError] = useState(false)

    const openReportDialog = async (reportedVoteId: string) => {
        setLoadError(false)
        try {
            const { ReportCommentDialog } = await loadDialog()
            setDialog(() => ReportCommentDialog)
            setVoteId(reportedVoteId)
            setOpen(true)
        } catch {
            setLoadError(true)
        }
    }

    const reportDialog = (
        <>
            {Dialog && projectId && talkId && voteId && (
                <Dialog
                    // Each comment starts with the confirmation
                    key={voteId}
                    open={isOpen}
                    onClose={() => setOpen(false)}
                    comment={{ projectId, talkId, voteId }}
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

    return { openReportDialog, reportDialog }
}
