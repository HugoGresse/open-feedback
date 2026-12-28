import { useState } from 'react'
import type { HoverboardV2Config } from '../../../core/models'
import Grid from '@mui/material/Grid'
import { Typography } from '@mui/material'
import { SetupHoverboardv2Form } from './SetupHoverboardv2Form.tsx'
import { SetupValidationContainer } from './validation/SetupValidationContainer.tsx'
import { PROJECT_TYPE_HOVERBOARDV2 } from '../../../core/setupType/projectApi'
import { Hoverboardv2Api } from '../../../core/setupType/hoverboardv2/Hoverboardv2Api'

export interface SetupHoverboardv2Props {
    submitText?: string
    leftColumnTitle?: string
    rightColumnTitle?: string
    onSubmit: (config: HoverboardV2Config) => void
    initialValues: HoverboardV2Config
    backText?: string
    onBack?: (values: HoverboardV2Config) => void
}

export const SetupHoverboardv2 = ({
    submitText,
    leftColumnTitle,
    rightColumnTitle,
    onSubmit,
    initialValues,
    backText,
    onBack,
}: SetupHoverboardv2Props) => {
    const [formChangeValues, onFormChange] =
        useState<HoverboardV2Config | null>(null)

    const formValues = formChangeValues || initialValues
    const isFieldNotEmpty =
        formValues &&
        formValues.projectId &&
        formValues.apiKey &&
        formValues.databaseURL

    return (
        <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
                {leftColumnTitle && (
                    <Typography variant="h5" component="h3">
                        {leftColumnTitle}
                    </Typography>
                )}
                <SetupHoverboardv2Form
                    submitText={submitText}
                    backText={backText}
                    onSubmit={onSubmit}
                    onBack={onBack}
                    initialValues={initialValues}
                    onFormChange={(values) => {
                        onFormChange(values)
                    }}
                />
            </Grid>
            {isFieldNotEmpty && (
                <Grid size={{ xs: 12, sm: 6 }}>
                    {rightColumnTitle && (
                        <Typography variant="h5" component="h3">
                            {rightColumnTitle}
                        </Typography>
                    )}
                    <SetupValidationContainer
                        setupType={PROJECT_TYPE_HOVERBOARDV2}
                        api={new Hoverboardv2Api(formValues)}
                    />
                </Grid>
            )}
        </Grid>
    )
}
