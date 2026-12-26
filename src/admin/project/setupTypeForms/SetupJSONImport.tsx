import { useState } from 'react'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'
import {
    type JSONImportFormValues,
    SetupJSONImportForm,
} from './SetupJSONImportForm'
import { SetupValidationContainer } from './validation/SetupValidationContainer.tsx'
import { PROJECT_TYPE_JSONIMPORT } from '../../../core/setupType/projectApi'
import { JsonImportApi } from '../../../core/setupType/jsonimport/JsonImportApi'
import {
    type EventData,
    parseEventJson,
} from '../../../core/setupType/eventDataNormalization'

interface SetupJSONImportProps {
    submitText?: string
    leftColumnTitle?: string
    rightColumnTitle?: string
    onSubmit: (config: { jsonData: EventData }) => void
    initialValues: JSONImportFormValues
    backText?: string
    onBack?: (values: JSONImportFormValues) => void
}

export const SetupJSONImport = ({
    submitText,
    leftColumnTitle,
    rightColumnTitle,
    onSubmit,
    initialValues,
    backText,
    onBack,
}: SetupJSONImportProps) => {
    const [formChangeValues, onFormChange] =
        useState<JSONImportFormValues | null>(null)

    const formValues = formChangeValues || initialValues
    const { data: parsedData } = parseEventJson(formValues?.jsonText || '')

    return (
        <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
                {leftColumnTitle && (
                    <Typography variant="h5" component="h3">
                        {leftColumnTitle}
                    </Typography>
                )}
                <SetupJSONImportForm
                    submitText={submitText}
                    backText={backText}
                    onSubmit={(config) => {
                        onSubmit(config)
                    }}
                    onBack={onBack}
                    initialValues={initialValues}
                    onFormChange={(values) => onFormChange(values)}
                />
            </Grid>
            {parsedData && (
                <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="h5" component="h3" gutterBottom>
                        {rightColumnTitle}
                    </Typography>
                    <SetupValidationContainer
                        setupType={PROJECT_TYPE_JSONIMPORT}
                        api={new JsonImportApi({ jsonData: parsedData })}
                    />
                </Grid>
            )}
        </Grid>
    )
}
