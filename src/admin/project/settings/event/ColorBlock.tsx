import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'
import { ColorBlockDialog } from './ColorBlockDialog.tsx'

const Color = styled.button<{ color: string }>`
    height: 45px;
    width: 45px;
    display: inline-block;
    border-radius: 2px;
    margin: -1px 5px 5px 0;
    ${(props) =>
        props.color
            ? `background-color: #${props.color};`
            : ` background-color: RED;`}
    border: 1px solid #eee;
    transition: all 200ms;
    ${(props) => (props.disabled ? `opacity: 0.6;` : ``)}

    &:hover {
        ${(props) => (props.disabled ? `` : `cursor: pointer;`)}
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
    }

    &::selected {
        background-color: 'transparent';
    }
`

interface ColorBlockProps {
    /** Hex color without `#`. */
    color: string
    onColorChanged: (color: string) => void
    onColorDeleted: (color: string) => void
    className?: string
    disabled?: boolean
}

export const ColorBlock = ({
    color,
    onColorChanged,
    onColorDeleted,
    className,
    disabled,
}: ColorBlockProps) => {
    const { t } = useTranslation()
    const [isPickerOpen, setPickerOpen] = useState(false)

    const onColorPicked = (color: string) => {
        setPickerOpen(false)
        onColorChanged(color)
    }

    const onColorDelete = (color: string) => {
        setPickerOpen(false)
        onColorDeleted(color)
    }

    const onColorClicked = () => {
        if (!disabled) {
            setPickerOpen(true)
        }
    }

    return (
        <>
            <Color
                type="button"
                aria-label={t('settingsEvent.editColor', {
                    color: `#${color}`,
                })}
                aria-haspopup="dialog"
                color={color}
                className={className}
                disabled={disabled}
                onClick={() => onColorClicked()}
            />

            <ColorBlockDialog
                // The picker starts from the color, a deletion changes it too
                key={color}
                open={isPickerOpen}
                color={color}
                onClose={(color) => () => onColorPicked(color)}
                onColorDeleted={(color) => () => onColorDelete(color)}
            />
        </>
    )
}
