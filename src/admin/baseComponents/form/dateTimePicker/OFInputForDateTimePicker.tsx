import { styled } from '@mui/material/styles'
import {
    PickersInputBase,
    PickersTextField,
    type PickersTextFieldProps,
    pickersInputBaseClasses,
} from '@mui/x-date-pickers/PickersTextField'
import { COLORS } from '../../../../constants/colors'

// The date picker field, styled as OFInput (the field is no longer an <input>
// since MUI X v9, so OFInput itself can't be the `textField` slot).
const OFPickersTextField = styled(PickersTextField)(({ theme }) => ({
    width: '100%',
    [`& .${pickersInputBaseClasses.root}`]: {
        height: 40,
        fontSize: 16,
        border: '1px solid #EEE',
        width: '100%',
        background: COLORS.WHITE,
        borderRadius: 2,
        boxSizing: 'border-box',
        color: COLORS.DARK_GRAY,
        '&:focus-within': {
            border: `1px solid ${theme.palette.primary.main}`,
        },
        '&:hover': {
            borderColor: '#bbb',
        },
    },
    [`& .${pickersInputBaseClasses.error}`]: {
        border: '1px solid #F00',
        boxShadow: '0px 1px 3px rgba(255,0,0, 0.3)',
    },
    [`& .${pickersInputBaseClasses.sectionsContainer}`]: {
        paddingLeft: 12,
    },
}))

/**
 * The date picker `textField` slot: OFInput's look, without the open picker
 * button (the picker opens when the field is focused or clicked).
 */
export const OFInputForDateTimePicker = ({
    slots,
    slotProps,
    ...props
}: PickersTextFieldProps) => {
    // The field passes the open picker button as the input's end adornment
    const { input, ...otherSlotProps } = slotProps ?? {}
    const inputSlotProps =
        input && typeof input === 'object'
            ? { ...input, endAdornment: undefined }
            : input
    return (
        <OFPickersTextField
            {...props}
            slots={{ ...slots, input: PickersInputBase }}
            slotProps={{ ...otherSlotProps, input: inputSlotProps }}
        />
    )
}
