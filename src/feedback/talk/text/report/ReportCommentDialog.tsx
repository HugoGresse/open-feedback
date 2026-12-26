import { useId, useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import { useTranslation } from 'react-i18next'
import {
    type CommentIds,
    type ReportOutcome,
    reportComment,
} from './reportComment'

export interface ReportCommentDialogProps {
    open: boolean
    onClose: () => void
    comment: CommentIds
    /** Once edited, a comment is another one to report. */
    text?: string
}

type ReportStep = 'confirm' | 'sending' | ReportOutcome

const MESSAGE_KEYS = {
    confirm: 'comment.reportDescription',
    sending: 'comment.reportDescription',
    sent: 'comment.reportSent',
    alreadyReported: 'comment.reportAlreadyReported',
    quotaReached: 'comment.reportQuotaReached',
    notFound: 'comment.reportNotFound',
    unreachable: 'comment.reportUnreachable',
    failed: 'comment.reportFailed',
} as const satisfies Record<ReportStep, string>

const FAILURES: ReportStep[] = [
    'quotaReached',
    'notFound',
    'unreachable',
    'failed',
]

export const ReportCommentDialog = ({
    open,
    onClose,
    comment,
    text,
}: ReportCommentDialogProps) => {
    const { t } = useTranslation()
    const id = useId()
    // By comment, and kept while closed: the user finds the result of a report
    // they left, even after they opened another comment
    const [steps, setSteps] = useState<Partial<Record<string, ReportStep>>>({})
    const commentKey = `${comment.voteId} ${text}`
    const step = steps[commentKey] ?? 'confirm'
    const setStep = (newStep: ReportStep) =>
        setSteps((current) => ({ ...current, [commentKey]: newStep }))
    const canSend = step === 'confirm' || step === 'failed'

    const sendReport = async () => {
        setStep('sending')
        setStep(await reportComment(comment))
    }

    // Not for good: a hidden comment can be public again, the quota renews
    const forgetFailure = () => {
        if (FAILURES.includes(step)) {
            setStep('confirm')
        }
    }

    return (
        <Dialog
            open={open}
            onClose={onClose}
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-message`}
            maxWidth="xs"
            slotProps={{ transition: { onExited: forgetFailure } }}
        >
            <DialogTitle id={`${id}-title`}>{t('comment.report')}</DialogTitle>
            <DialogContent>
                <DialogContentText
                    id={`${id}-message`}
                    aria-live="polite"
                    color="textPrimary"
                >
                    {t(MESSAGE_KEYS[step])}
                </DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button color="inherit" onClick={onClose}>
                    {/* A report being sent can't be cancelled */}
                    {t(
                        canSend ? 'comment.reportCancel' : 'comment.reportClose'
                    )}
                </Button>
                {(canSend || step === 'sending') && (
                    <Button
                        variant="contained"
                        color="secondary"
                        loading={step === 'sending'}
                        onClick={sendReport}
                    >
                        {t(
                            step === 'failed'
                                ? 'comment.reportRetry'
                                : 'comment.reportConfirm'
                        )}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    )
}
