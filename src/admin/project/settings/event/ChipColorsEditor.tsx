import { useEffect, useRef } from 'react'
import AddIcon from '@mui/icons-material/AddCircleOutlineOutlined'
import { ColorBlock } from './ColorBlock.tsx'
import IconButton from '@mui/material/IconButton'
import { styled } from '@mui/material/styles'
import { newRandomHexColor } from '../../../../utils/colorsUtils'
import { useTranslation } from 'react-i18next'
import type { FieldProps } from 'formik'
import { getFieldLabelId } from '../../../baseComponents/form/formControl/OFFormControl.tsx'

const FloatingColorBlock = styled(ColorBlock)({
    float: 'left',
})

const AddButton = styled(IconButton)({
    float: 'left',
    padding: 8,
})

/** Hex colors without `#`. */
export type ChipColorsEditorProps = FieldProps<string[] | undefined>

export const ChipColorsEditor = ({ field, form }: ChipColorsEditorProps) => {
    const { t } = useTranslation()
    const groupRef = useRef<HTMLDivElement>(null)

    // The last swatch is gone once deleted, with the focus: the one before it
    // takes it, or the add button
    const deletedLastIndex = useRef<number | null>(null)
    useEffect(() => {
        const index = deletedLastIndex.current
        if (index !== null && field.value?.length === index) {
            deletedLastIndex.current = null
            groupRef.current
                ?.querySelectorAll('button')
                [Math.max(index - 1, 0)]?.focus()
        }
    }, [field.value])

    // By index: two swatches can hold the same color
    const onColorChanges = (colorIndex: number, newColor: string) => {
        form.setFieldValue(
            field.name,
            field.value?.map((color, index) =>
                index === colorIndex ? newColor : color
            )
        )
    }

    const addColor = () => {
        // field.value is the Redux project array: copy it, never mutate it
        form.setFieldValue(field.name, [
            ...(field.value ?? []),
            newRandomHexColor(),
        ])
    }

    const onColorDeleted = (colorIndex: number) => {
        if (colorIndex + 1 === field.value?.length) {
            deletedLastIndex.current = colorIndex
        }
        form.setFieldValue(
            field.name,
            field.value?.filter((_, index) => index !== colorIndex)
        )
    }

    return (
        // biome-ignore lint/a11y/useSemanticElements: it has its label already
        <div
            ref={groupRef}
            id="chipColors"
            role="group"
            aria-labelledby={getFieldLabelId(field.name)}
        >
            {field.value &&
                field.value.map((color, index) => {
                    return (
                        <FloatingColorBlock
                            // Not by color: the focus comes back to the swatch
                            // once its new color is picked
                            key={index}
                            color={color}
                            disabled={form.isSubmitting}
                            onColorChanged={(newColor) =>
                                onColorChanges(index, newColor)
                            }
                            onColorDeleted={() => onColorDeleted(index)}
                        />
                    )
                })}
            <AddButton
                aria-label={t('settingsEvent.newChipColors')}
                disabled={form.isSubmitting}
                onClick={() => addColor()}
                size="large"
            >
                <AddIcon />
            </AddButton>
        </div>
    )
}
