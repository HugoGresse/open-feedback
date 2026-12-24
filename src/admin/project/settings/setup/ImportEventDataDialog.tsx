import { useEffect, useRef, useState } from 'react'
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
import {
    ImportInterruptedError,
    type ImportSummary,
} from '../../core/actions/importEventData'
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
import { ImportProgress } from './ImportProgress.tsx'

const TITLE_ID = 'import-event-data-title'
const NOTHING_SAVED: ImportSummary = { talkCount: 0, speakerCount: 0 }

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
    const [saved, setSaved] = useState(NOTHING_SAVED)
    const [isStalled, setStalled] = useState(false)
    const hasSavedData = useRef(false)
    const isOpen = useRef(true)

    useEffect(() => {
        isOpen.current = true
        return () => {
            isOpen.current = false
        }
    }, [])

    const describeError = (error: unknown): string[] => {
        const cause =
            error instanceof ImportInterruptedError ? error.cause : error
        const written =
            error instanceof ImportInterruptedError
                ? error.written
                : NOTHING_SAVED
        const details =
            cause instanceof InvalidEventDataError
                ? cause.errors
                : [String(cause)]

        if (written.talkCount + written.speakerCount > 0) {
            return [
                t('settingsSetup.eventImport.interrupted', {
                    talks: written.talkCount,
                    speakers: written.speakerCount,
                }),
                ...details,
            ]
        }
        return [
            hasSavedData.current
                ? t('settingsSetup.eventImport.nothingMoreWritten')
                : t('settingsSetup.eventImport.nothingWritten'),
            ...details,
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
        setSaved(NOTHING_SAVED)
        setStalled(false)
        setImporting(true)
        try {
            const { talkCount, speakerCount } = await dispatch(
                importIntoEvent(projectId, data, (written) => {
                    hasSavedData.current = true
                    setSaved(written)
                    setStalled(false)
                })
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
            if (isOpen.current) onClose()
        } catch (error) {
            const messages = describeError(error)
            if (!isOpen.current) {
                dispatch(
                    addNotification({
                        type: 'error',
                        message: messages.join(' '),
                    })
                )
                return
            }
            setErrors(messages)
            // What was saved before the failure is now updated, not added
            await prepareImport(projectId, data)
                .then((plan) => setReview({ data, plan }))
                .catch(() => undefined)
        } finally {
            setStalled(false)
            setImporting(false)
        }
    }

    const canClose = !isImporting || isStalled

    return (
        <Dialog
            open
            fullWidth
            maxWidth="md"
            onClose={(_, reason) => {
                // A click next to the dialog must not lose the pasted JSON
                if (reason !== 'backdropClick' && canClose) onClose()
            }}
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
                    <>
                        <ImportPlanSummary plan={review.plan} />
                        {isImporting && (
                            <ImportProgress
                                saved={saved}
                                onStalled={() => setStalled(true)}
                            />
                        )}
                    </>
                ) : (
                    <SetupJSONImportForm
                        initialValues={formValues}
                        onFormChange={(values) => {
                            setFormValues(values)
                            setErrors([])
                        }}
                        submitText={t('settingsSetup.eventImport.review')}
                        onSubmit={reviewImport}
                        backText={t('common.cancel')}
                        onBack={onClose}
                    />
                )}
            </DialogContent>
            {review && (
                <DialogActions>
                    {isStalled && (
                        <OFButton style={{ design: 'text' }} onClick={onClose}>
                            {t('common.close')}
                        </OFButton>
                    )}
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
