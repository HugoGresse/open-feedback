import { useEffect, useRef } from 'react'
import Chrome, { ChromeInputType } from '@uiw/react-color-chrome'
import type { ColorResult, HsvaColor } from '@uiw/color-convert'
import { styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { COLORS, HEX_COLORS } from '../../../../constants/colors'

const BorderedChromePicker = styled(Chrome)({
    boxShadow: 'none !important',
    border: '1px solid #ccc',
    '& label': {
        // Set inline by the picker, a grey too light for a text
        color: `${HEX_COLORS.GRAY} !important`,
    },
    // Set inline by the picker too, to none
    '& .w-color-interactive:focus-visible': {
        outline: `2px solid ${COLORS.ADMIN_SECONDARY} !important`,
        outlineOffset: 2,
    },
    // Inside, the dialog would cut it. The white line stands out on dark colors.
    '& .w-color-saturation:focus-visible': {
        outlineOffset: -2,
        boxShadow: `inset 0 0 0 4px ${COLORS.WHITE}`,
    },
})

const setAttributes = (
    element: Element | null | undefined,
    attributes: Record<string, string | number>
) => {
    for (const [name, value] of Object.entries(attributes)) {
        element?.setAttribute(name, String(value))
    }
}

interface ColorPickerProps {
    color: HsvaColor
    onChange: (color: ColorResult) => void
}

export const ColorPicker = ({ color, onChange }: ColorPickerProps) => {
    const { t } = useTranslation()
    const pickerRef = useRef<HTMLDivElement>(null)

    // The picker takes no props for its sliders, which work with the arrows but
    // are plain elements without a role nor a name
    useEffect(() => {
        const picker = pickerRef.current
        const saturation = Math.round(color.s)
        setAttributes(picker?.querySelector('.w-color-saturation'), {
            role: 'slider',
            'aria-label': t('settingsEvent.colorShade'),
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': saturation,
            'aria-valuetext': t('settingsEvent.colorShadeValue', {
                saturation,
                brightness: Math.round(color.v),
            }),
        })
        setAttributes(
            picker?.querySelector('.w-color-hue .w-color-interactive'),
            {
                role: 'slider',
                'aria-label': t('settingsEvent.colorHue'),
                'aria-valuemin': 0,
                'aria-valuemax': 360,
                'aria-valuenow': Math.round(color.h),
            }
        )
        // The preview of the color is a slider too, that changes nothing
        setAttributes(
            picker?.querySelector(
                '.w-color-alpha:not(.w-color-hue) .w-color-interactive'
            ),
            { tabindex: -1 }
        )
    }, [color, t])

    return (
        <BorderedChromePicker
            ref={pickerRef}
            color={color}
            showAlpha={false}
            showTriangle={false}
            inputType={ChromeInputType.HEXA}
            onChange={onChange}
        />
    )
}
