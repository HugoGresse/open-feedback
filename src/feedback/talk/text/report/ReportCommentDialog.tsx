import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../../baseComponents/ui/Button.tsx'
import { Dialog } from '../../../../baseComponents/ui/Dialog.tsx'
import { Text } from '../../../../baseComponents/ui/Text.tsx'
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
    const messageId = useId()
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
            onClosed={forgetFailure}
            size="small"
            title={t('comment.report')}
            describedBy={messageId}
            actions={
                <>
                    <Button color="inherit" onClick={onClose}>
                        {/* A report being sent can't be cancelled */}
                        {t(
                            canSend
                                ? 'comment.reportCancel'
                                : 'comment.reportClose'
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
                </>
            }
        >
            <Text id={messageId} aria-live="polite">
                {t(MESSAGE_KEYS[step])}
            </Text>
        </Dialog>
    )
}
