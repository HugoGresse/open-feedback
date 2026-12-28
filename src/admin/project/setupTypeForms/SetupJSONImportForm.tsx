import { useRef, useState } from 'react'
import { Form, Formik } from 'formik'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Collapse from '@mui/material/Collapse'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import UploadIcon from '@mui/icons-material/UploadFile'
import { styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import clipboardCopy from 'clipboard-copy'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { FormikObserver } from '../../baseComponents/form/formik/FormikObserver'
import jsonModel from './jsonmodel.json'
import {
    type EventData,
    parseEventJson,
} from '../../../core/setupType/eventDataNormalization'

const JsonExample = styled('div')({
    background: '#EEE',
    padding: 12,
    marginTop: 32,
})

const JsonExamplePre = styled('pre')({
    overflow: 'auto',
})

const JsonCopyButton = styled(OFButton)({
    position: 'absolute',
    right: 0,
    top: 10,
})

const listEntries = (entries: string[]): string =>
    entries.slice(0, 5).join(', ') + (entries.length > 5 ? '…' : '')

export interface JSONImportFormValues {
    jsonText: string
}

interface SetupJSONImportFormProps {
    onBack?: (values: JSONImportFormValues) => void
    /** The form can be submitted again once a returned promise settles. */
    onSubmit: (config: { jsonData: EventData }) => void | Promise<void>
    submitText?: string
    backText?: string
    initialValues: JSONImportFormValues
    onFormChange?: (values: JSONImportFormValues) => void
}

export const SetupJSONImportForm = ({
    onBack,
    onSubmit,
    submitText,
    backText,
    initialValues,
    onFormChange,
}: SetupJSONImportFormProps) => {
    const { t } = useTranslation()
    const [isExampleOpen, setExampleOpen] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)

    return (
        <Formik
            initialValues={initialValues}
            validate={(values: JSONImportFormValues) => {
                const { data, error, problems } = parseEventJson(
                    values.jsonText
                )
                if (!values.jsonText || !values.jsonText.trim()) {
                    return { jsonText: t('settingsSetup.jsonImport.required') }
                }
                if (error || !data) {
                    return {
                        jsonText: t('settingsSetup.jsonImport.invalidJson', {
                            error: error || '',
                        }),
                    }
                }
                if (problems.length > 0) {
                    return {
                        jsonText: problems
                            .map(({ code, collection, entries }) =>
                                t(`settingsSetup.jsonImport.problems.${code}`, {
                                    collection,
                                    entries: listEntries(entries),
                                })
                            )
                            .join('\n'),
                    }
                }
                return {}
            }}
            onSubmit={(values) => {
                const { data } = parseEventJson(values.jsonText)
                return data ? onSubmit({ jsonData: data }) : undefined
            }}
        >
            {({ isSubmitting, values, errors, setFieldValue }) => {
                const readFile = (file?: File) => {
                    if (!file) {
                        return
                    }
                    const reader = new FileReader()
                    reader.onload = (e) => {
                        setFieldValue(
                            'jsonText',
                            String(e.target?.result ?? '')
                        )
                    }
                    reader.readAsText(file)
                }

                return (
                    <Form method="POST">
                        {onFormChange && (
                            <FormikObserver
                                value={values}
                                onChange={(v: JSONImportFormValues) =>
                                    onFormChange(v)
                                }
                            />
                        )}

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="application/json,.json"
                            style={{ display: 'none' }}
                            data-testid="json-file-input"
                            onChange={(e) => {
                                readFile(e.target.files?.[0])
                                // So the same file, once fixed, can be picked again
                                e.target.value = ''
                            }}
                        />
                        <Button
                            variant="outlined"
                            disabled={isSubmitting}
                            startIcon={<UploadIcon />}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {t('settingsSetup.jsonImport.uploadFile')}
                        </Button>

                        <Typography
                            id="json-text-label"
                            variant="body2"
                            sx={{ marginTop: 2, marginBottom: 1 }}
                        >
                            {t('settingsSetup.jsonImport.orPaste')}
                        </Typography>
                        <TextField
                            id="jsonText"
                            name="jsonText"
                            disabled={isSubmitting}
                            multiline
                            minRows={8}
                            maxRows={20}
                            fullWidth
                            placeholder={
                                '{\n  "sessions": {},\n  "speakers": {}\n}'
                            }
                            value={values.jsonText}
                            onChange={(e) =>
                                setFieldValue('jsonText', e.target.value)
                            }
                            error={Boolean(errors.jsonText)}
                            helperText={errors.jsonText as string}
                            slotProps={{
                                formHelperText: {
                                    sx: { whiteSpace: 'pre-line' },
                                },
                                htmlInput: {
                                    'aria-labelledby': 'json-text-label',
                                    style: {
                                        fontFamily: 'monospace',
                                        fontSize: 12,
                                    },
                                },
                            }}
                        />

                        <JsonExample>
                            <Button
                                sx={{ width: '100%' }}
                                aria-expanded={isExampleOpen}
                                onClick={() => setExampleOpen(!isExampleOpen)}
                            >
                                {t('settingsSetup.json.showJsonModel')}{' '}
                                <ArrowDownIcon />
                            </Button>
                            <Collapse
                                in={isExampleOpen}
                                sx={{ position: 'relative' }}
                            >
                                <JsonCopyButton
                                    style={{ design: 'text' }}
                                    variant="outlined"
                                    onClick={() =>
                                        clipboardCopy(
                                            JSON.stringify(
                                                jsonModel,
                                                undefined,
                                                4
                                            )
                                        )
                                    }
                                >
                                    {t('common.copy')}
                                </JsonCopyButton>
                                <JsonExamplePre>
                                    {JSON.stringify(jsonModel, undefined, 4)}
                                    <br />
                                    Required fields:
                                    <br />- session.title
                                    <br />- session.id
                                    <br />- speakers: {'{}'}
                                    <br />
                                    Optional fields: all others
                                </JsonExamplePre>
                            </Collapse>
                        </JsonExample>

                        <Box
                            sx={{
                                justifyContent: 'space-between',
                                display: 'flex',
                            }}
                        >
                            {backText && (
                                <OFButton
                                    disabled={isSubmitting}
                                    onClick={() => onBack && onBack(values)}
                                    style={{
                                        type: 'big',
                                        design: 'text',
                                        marginTop: 64,
                                    }}
                                >
                                    {backText}
                                </OFButton>
                            )}

                            {submitText && (
                                <OFButton
                                    disabled={isSubmitting}
                                    type="submit"
                                    style={{ type: 'big', marginTop: 64 }}
                                >
                                    {submitText}
                                </OFButton>
                            )}
                        </Box>
                    </Form>
                )
            }}
        </Formik>
    )
}
