import { useState } from 'react'
import { object, string } from 'yup'
import { Form, Formik } from 'formik'
import { OFFormControlInputFormiked } from '../../baseComponents/form/formControl/OFFormControlInputFormiked.tsx'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import Collapse from '@mui/material/Collapse'
import { styled } from '@mui/material/styles'
import ArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import Box from '@mui/material/Box'
import { FormikObserver } from '../../baseComponents/form/formik/FormikObserver'
import jsonModel from './jsonmodel.json'
import clipboardCopy from 'clipboard-copy'
import Button from '@mui/material/Button'
import { useTranslation } from 'react-i18next'
import type { JsonUrlConfig } from '../../../core/models'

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

interface SetupJSONFormProps {
    onBack?: (values: JsonUrlConfig) => void
    onSubmit: (config: JsonUrlConfig) => void
    submitText?: string
    backText?: string
    initialValues: JsonUrlConfig
    onFormChange?: (values: JsonUrlConfig) => void
}

export const SetupJSONForm = ({
    onBack,
    onSubmit,
    submitText,
    backText,
    initialValues,
    onFormChange,
}: SetupJSONFormProps) => {
    const [isExampleOpen, setExampleOpen] = useState(false)
    const { t } = useTranslation()

    return (
        <Formik<JsonUrlConfig>
            validationSchema={object().shape({
                jsonUrl: string()
                    .url(t('settingsSetup.json.jsonUrlValid'))
                    .required(t('settingsSetup.json.jsonUrlRequired')),
            })}
            initialValues={initialValues}
            onSubmit={(values) =>
                onSubmit({
                    jsonUrl: values.jsonUrl,
                })
            }
        >
            {({ isSubmitting, values }) => (
                <Form method="POST">
                    {onFormChange && (
                        <FormikObserver
                            value={values}
                            onChange={(values) => onFormChange(values)}
                        />
                    )}
                    <OFFormControlInputFormiked
                        name={t('settingsSetup.json.fieldJsonUrl')}
                        fieldName="jsonUrl"
                        type="text"
                        isSubmitting={isSubmitting}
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
                                        JSON.stringify(jsonModel, undefined, 4)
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
                                onClick={() => onBack?.(values)}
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
            )}
        </Formik>
    )
}
