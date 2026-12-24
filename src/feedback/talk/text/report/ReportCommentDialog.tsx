import { useId, useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import { useTranslation } from 'react-i18next'
import { type ReportOutcome, reportComment } from './reportComment'

export interface ReportCommentDialogProps {
    open: boolean
    onClose: () => void
    projectId: string
    voteId: string
}

type ReportStep = 'confirm' | 'sending' | ReportOutcome

const MESSAGE_KEYS = {
    confirm: 'comment.reportDescription',
    sending: 'comment.reportDescription',
    sent: 'comment.reportSent',
    alreadyReported: 'comment.reportAlreadyReported',
    failed: 'comment.reportFailed',
} as const satisfies Record<ReportStep, string>

export const ReportCommentDialog = ({
    open,
    onClose,
    projectId,
    voteId,
}: ReportCommentDialogProps) => {
    const { t } = useTranslation()
    const id = useId()
    const [step, setStep] = useState<ReportStep>('confirm')
    const isDone = step === 'sent' || step === 'alreadyReported'

    const sendReport = async () => {
        setStep('sending')
        setStep(await reportComment(projectId, voteId))
    }

    return (
        <Dialog
            open={open}
            onClose={onClose}
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-message`}
            maxWidth="xs"
            slotProps={{
                // Not while it closes: the text would change under the user
                transition: {
                    onExited: () => step !== 'sending' && setStep('confirm'),
                },
            }}
        >
            <DialogTitle id={`${id}-title`}>
                {t('comment.reportTitle')}
            </DialogTitle>
            <DialogContent>
                <DialogContentText id={`${id}-message`} aria-live="polite">
                    {t(MESSAGE_KEYS[step])}
                </DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button color="inherit" onClick={onClose}>
                    {t(isDone ? 'comment.reportClose' : 'comment.reportCancel')}
                </Button>
                {!isDone && (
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
