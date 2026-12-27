import { useState } from 'react'
import Button from '@mui/material/Button'
import Chrome, { ChromeInputType } from '@uiw/react-color-chrome'
import {
    type ColorResult,
    type HsvaColor,
    hexToHsva,
    hsvaToHex,
} from '@uiw/color-convert'
import Dialog from '@mui/material/Dialog'
import { styled } from '@mui/material/styles'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import DeleteIcon from '@mui/icons-material/Delete'
import { useTranslation } from 'react-i18next'
import { HEX_COLORS } from '../../../../constants/colors'

const BorderedChromePicker = styled(Chrome)({
    boxShadow: 'none !important',
    border: '1px solid #ccc',
    '& label': {
        // Set inline by the picker, a grey too light for a text
        color: `${HEX_COLORS.GRAY} !important`,
    },
})

/**
 * Chip colors are stored as 6-digit hex without `#`. Older projects may hold
 * malformed values (5 digits), shown as black like the previous picker did.
 */
const storedColorToHsva = (color: string): HsvaColor =>
    hexToHsva(/^[0-9a-f]{6}$/i.test(color) ? `#${color}` : '#000000')

interface ColorBlockDialogProps {
    /** Hex color without `#`. */
    color: string
    open: boolean
    /** Returns the handler closing the dialog with the given color. */
    onClose: (color: string) => () => void
    /** Returns the handler deleting the given color. */
    onColorDeleted: (color: string) => () => void
}

export const ColorBlockDialog = ({
    color,
    open,
    onClose,
    onColorDeleted,
}: ColorBlockDialogProps) => {
    // HSVA, not hex: a hex string loses the hue of greys, black and white, so
    // the hue slider would snap back to red on them.
    const [pickerColor, setPickerColor] = useState<HsvaColor>(() =>
        storedColorToHsva(color)
    )
    const { t } = useTranslation()

    const onColorPicked = ({ hsva }: ColorResult) => {
        setPickerColor({ ...hsva, a: 1 })
    }

    // Cancel keeps the original color, and resets the picker to it
    const onCancel = () => {
        setPickerColor(storedColorToHsva(color))
        onClose(color)()
    }

    // The dialog may then be the one of the next color, if it is the same
    const onDelete = () => {
        setPickerColor(storedColorToHsva(color))
        onColorDeleted(color)()
    }

    return (
        <Dialog
            open={open}
            onClose={onCancel}
            aria-labelledby="dialog-color-picker"
        >
            <DialogTitle id="dialog-color-picker">
                {t('settingsEvent.chooseColor')}
            </DialogTitle>
            <DialogContent>
                <BorderedChromePicker
                    color={pickerColor}
                    showAlpha={false}
                    showTriangle={false}
                    inputType={ChromeInputType.HEXA}
                    onChange={onColorPicked}
                />
                <br />
            </DialogContent>
            <DialogActions>
                <Button onClick={onDelete}>
                    <DeleteIcon />
                    {t('settingsEvent.delete')}
                </Button>
                <Button onClick={onCancel} color="primary">
                    {t('settingsEvent.cancel')}
                </Button>
                <Button
                    onClick={onClose(hsvaToHex(pickerColor).replace('#', ''))}
                    color="primary"
                    variant="contained"
                >
                    {t('settingsEvent.pick')}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
