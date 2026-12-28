import type { ReactNode } from 'react'
import InputLabel, {
    inputLabelClasses,
    type InputLabelProps,
} from '@mui/material/InputLabel'
import FormControl from '@mui/material/FormControl'
import { ErrorMessage, useField } from 'formik'
import Typography from '@mui/material/Typography'
import { useTheme, type PaletteColor } from '@mui/material'

// `inputLabel` is a custom palette key set on the admin theme (AdminApp.tsx);
// the MUI Palette type is not augmented with it, hence the local narrowing.
type PaletteColorWithInputLabel = PaletteColor & { inputLabel?: string }

// By the id of the labelled element: the image panel edits a field that is
// already in the form under it, with a button
export const getFieldLabelId = (inputId: string) => `${inputId}-label`
export const getFieldErrorId = (inputId: string) => `${inputId}-error`

export interface OFFormControlProps {
    // Label displayed above the field
    name?: ReactNode
    fieldName: string
    displayErrorMessageDirectly?: boolean
    children?: ReactNode
    noTopMargin?: boolean
    color?: InputLabelProps['color']
    // Id of the labelled element, the field name by default
    htmlFor?: string
    // Ignored, accepted for call-site compatibility
    type?: string
}

export const OFFormControl = ({
    name,
    fieldName,
    displayErrorMessageDirectly,
    children,
    noTopMargin,
    color,
    htmlFor = fieldName,
}: OFFormControlProps) => {
    const theme = useTheme()
    const [, meta] = useField(fieldName)

    return (
        <FormControl
            sx={{
                width: '100%',
                marginTop: !noTopMargin ? 3 : 0,
            }}
        >
            {name && (
                <InputLabel
                    shrink
                    id={getFieldLabelId(htmlFor)}
                    htmlFor={htmlFor}
                    variant="standard"
                    sx={{
                        fontSize: theme.typography.fontSize * 1.2,
                        position: 'relative',
                        [`&.${inputLabelClasses.focused}`]: {
                            color: `${(theme.palette.primary as PaletteColorWithInputLabel).inputLabel} !important`,
                        },
                    }}
                    color={color}
                >
                    {name}
                </InputLabel>
            )}
            {children}
            {displayErrorMessageDirectly && meta.error && (
                <Typography
                    id={getFieldErrorId(htmlFor)}
                    color="error"
                    role="alert"
                >
                    {meta.error}
                </Typography>
            )}
            {!displayErrorMessageDirectly && (
                <ErrorMessage
                    name={fieldName}
                    render={(msg) => (
                        <Typography id={getFieldErrorId(htmlFor)} role="alert">
                            {msg}
                        </Typography>
                    )}
                />
            )}
        </FormControl>
    )
}
