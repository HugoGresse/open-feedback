import { type ComponentType, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Snackbar } from '../../../../baseComponents/customComponent/Snackbar.tsx'
import { useAppSelector } from '../../../../store'
import { loadOnce } from '../../../../utils/loadOnce'
import { getProjectIdSelector } from '../../../project/projectSelectors'
import type { TextVoteResult } from '../../core/getVoteResultSelectorSelector'
import { getSelectedTalkIdSelector } from '../../core/talkSelectors'
import type { ReportCommentDialogProps } from './ReportCommentDialog.tsx'

type ReportedComment = Pick<TextVoteResult, 'id' | 'text'>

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
    const [comment, setComment] = useState<ReportedComment | null>(null)
    const [isOpen, setOpen] = useState(false)
    const [hasLoadError, setLoadError] = useState(false)

    const openReportDialog = async (reportedComment: ReportedComment) => {
        setLoadError(false)
        try {
            const { ReportCommentDialog } = await loadDialog()
            setDialog(() => ReportCommentDialog)
            setComment(reportedComment)
            setOpen(true)
        } catch {
            setLoadError(true)
        }
    }

    const reportDialog = (
        <>
            {Dialog && projectId && talkId && comment && (
                <Dialog
                    open={isOpen}
                    onClose={() => setOpen(false)}
                    comment={{ projectId, talkId, voteId: comment.id }}
                    text={comment.text}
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
