import { type FocusEventHandler, type KeyboardEvent, useRef } from 'react'
import type { DateTime } from 'luxon'
import {
    useParsedFormat,
    usePickerAdapter,
    usePickerContext,
    useSplitFieldProps,
} from '@mui/x-date-pickers/hooks'
import { useValidation, validateDateTime } from '@mui/x-date-pickers/validation'
import type { DateTimePickerFieldProps } from '@mui/x-date-pickers/DateTimePicker'
import { inputBaseClasses } from '@mui/material/InputBase'
import { OFInput } from '../input/OFInput.tsx'
import { COLORS } from '../../../../constants/colors'

const OPEN_KEYS = ['Enter', ' ', 'ArrowDown']
const CLEAR_KEYS = ['Backspace', 'Delete']

interface OFDateTimeFieldProps extends DateTimePickerFieldProps {
    onFocus?: FocusEventHandler
    /** Backspace and Delete empty the field. */
    clearable?: boolean
}

/**
 * The date picker `field` slot: an OFInput that opens the picker, on a click or
 * with the keyboard. The date is not typed in it: its format has no month nor
 * year, a typed date would silently move to the current month.
 */
export const OFDateTimeField = (props: OFDateTimeFieldProps) => {
    const { internalProps, forwardedProps } = useSplitFieldProps(
        props,
        'date-time'
    )
    const { value, timezone, open, setOpen, clearValue, ...picker } =
        usePickerContext<DateTime | null>()
    const adapter = usePickerAdapter()
    const placeholder = useParsedFormat()
    const { hasValidationError } = useValidation({
        validator: validateDateTime,
        value,
        timezone,
        props: internalProps,
    })

    // A tap on the field closes the open picker, then is a click
    const wasOpenWhenPressed = useRef(false)

    const openPicker = () => {
        // Opening it twice would change the value its Cancel button restores
        if (!open && !picker.disabled) {
            setOpen(true)
        }
    }

    const onKeyDown = (event: KeyboardEvent) => {
        if (OPEN_KEYS.includes(event.key)) {
            // Enter would submit the form, the others scroll the page
            event.preventDefault()
            openPicker()
        } else if (forwardedProps.clearable && CLEAR_KEYS.includes(event.key)) {
            event.preventDefault()
            clearValue()
        }
    }

    return (
        <OFInput
            forwardedRef={picker.triggerRef}
            name={picker.name}
            value={
                value && adapter.isValid(value)
                    ? adapter.formatByString(value, picker.fieldFormat)
                    : ''
            }
            placeholder={placeholder}
            readOnly
            disabled={picker.disabled}
            error={hasValidationError}
            onFocus={forwardedProps.onFocus}
            onPointerDown={() => {
                wasOpenWhenPressed.current = open
            }}
            onClick={() => {
                if (!wasOpenWhenPressed.current) {
                    openPicker()
                }
                wasOpenWhenPressed.current = false
            }}
            onKeyDown={onKeyDown}
            inputProps={{ 'aria-haspopup': 'dialog' }}
            sx={{
                // An empty field shows its format, as dark as a value
                [`& .${inputBaseClasses.input}::placeholder`]: {
                    color: COLORS.DARK_GRAY,
                    opacity: 1,
                },
            }}
        />
    )
}
