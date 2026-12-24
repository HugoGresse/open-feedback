import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { useTranslation } from 'react-i18next'
import { useAppDispatch } from '../../../../store'
import type { EventData } from '../../../../core/setupType/eventDataNormalization'
import { addNotification } from '../../../notification/notifcationActions'
import { OFButton } from '../../../baseComponents/button/OFButton.tsx'
import { ImportInterruptedError } from '../../core/actions/importEventData'
import {
    importIntoEvent,
    InvalidEventDataError,
    prepareImport,
} from '../../core/actions/importIntoEvent'
import type { ImportPlan } from '../../core/actions/importPlan'
import {
    type JSONImportFormValues,
    SetupJSONImportForm,
} from '../../setupTypeForms/SetupJSONImportForm'
import { ImportPlanSummary } from './ImportPlanSummary.tsx'

const TITLE_ID = 'import-event-data-title'

interface ImportEventDataDialogProps {
    projectId: string
    onClose: () => void
}

export const ImportEventDataDialog = ({
    projectId,
    onClose,
}: ImportEventDataDialogProps) => {
    const { t } = useTranslation()
    const dispatch = useAppDispatch()
    const [formValues, setFormValues] = useState<JSONImportFormValues>({
        jsonText: '',
    })
    const [review, setReview] = useState<{
        data: EventData
        plan: ImportPlan
    } | null>(null)
    const [errors, setErrors] = useState<string[]>([])
    const [isImporting, setImporting] = useState(false)

    const describeError = (error: unknown): string[] => {
        if (error instanceof ImportInterruptedError) {
            const { talkCount, speakerCount } = error.written
            return [
                talkCount + speakerCount > 0
                    ? t('settingsSetup.eventImport.interrupted', {
                          talks: talkCount,
                          speakers: speakerCount,
                      })
                    : t('settingsSetup.eventImport.nothingWritten'),
                String(error.cause),
            ]
        }
        return [
            t('settingsSetup.eventImport.nothingWritten'),
            ...(error instanceof InvalidEventDataError
                ? error.errors
                : [String(error)]),
        ]
    }

    const reviewImport = async ({ jsonData }: { jsonData: EventData }) => {
        setErrors([])
        try {
            const plan = await prepareImport(projectId, jsonData)
            setReview({ data: jsonData, plan })
        } catch (error) {
            setErrors(describeError(error))
        }
    }

    const runImport = async (data: EventData) => {
        setErrors([])
        setImporting(true)
        try {
            const { talkCount, speakerCount } = await dispatch(
                importIntoEvent(projectId, data)
            )
            dispatch(
                addNotification({
                    type: 'success',
                    message: t('settingsSetup.eventImport.success', {
                        talks: talkCount,
                        speakers: speakerCount,
                    }),
                })
            )
            onClose()
        } catch (error) {
            setErrors(describeError(error))
            // What was saved before the failure is now updated, not added
            await prepareImport(projectId, data)
                .then((plan) => setReview({ data, plan }))
                .catch(() => undefined)
        } finally {
            setImporting(false)
        }
    }

    return (
        <Dialog
            open
            fullWidth
            maxWidth="md"
            onClose={isImporting ? undefined : onClose}
            aria-labelledby={TITLE_ID}
        >
            <DialogTitle id={TITLE_ID}>
                {t('settingsSetup.eventImport.title')}
            </DialogTitle>
            {errors.length > 0 && (
                <Alert
                    severity="error"
                    sx={{ whiteSpace: 'pre-line', marginX: 3, flexShrink: 0 }}
                >
                    {errors.join('\n')}
                </Alert>
            )}
            <DialogContent>
                {review ? (
                    <ImportPlanSummary plan={review.plan} />
                ) : (
                    <SetupJSONImportForm
                        initialValues={formValues}
                        onFormChange={setFormValues}
                        submitText={t('settingsSetup.eventImport.review')}
                        onSubmit={reviewImport}
                        backText={t('common.cancel')}
                        onBack={onClose}
                    />
                )}
            </DialogContent>
            {review && (
                <DialogActions>
                    <OFButton
                        disabled={isImporting}
                        style={{ design: 'text' }}
                        onClick={() => {
                            setErrors([])
                            setReview(null)
                        }}
                    >
                        {t('common.back')}
                    </OFButton>
                    <OFButton
                        disabled={isImporting}
                        loading={isImporting}
                        style={{ padding: '6px 16px' }}
                        onClick={() => runImport(review.data)}
                    >
                        {t('settingsSetup.eventImport.confirm')}
                    </OFButton>
                </DialogActions>
            )}
        </Dialog>
    )
}
