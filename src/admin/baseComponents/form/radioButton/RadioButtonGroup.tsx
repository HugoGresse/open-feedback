import type { ReactNode } from 'react'
import RadioGroup from '@mui/material/RadioGroup'
import { ErrorMessage } from 'formik'
import { Typography } from '@mui/material'

export interface RadioButtonGroupProps {
    fieldName: string
    /** Accessible name of the group. */
    label: string
    children?: ReactNode
}

export const RadioButtonGroup = ({
    fieldName,
    label,
    children,
}: RadioButtonGroupProps) => {
    return (
        <RadioGroup aria-label={label}>
            {children}
            <ErrorMessage
                name={fieldName}
                render={(msg) => (
                    <Typography color="error" role="alert">
                        {msg}
                    </Typography>
                )}
            />
        </RadioGroup>
    )
}
