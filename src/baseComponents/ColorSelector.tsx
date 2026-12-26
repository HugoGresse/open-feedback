import type { FC } from 'react'
import { useTranslation } from 'react-i18next'
import { classNames } from '../utils/classNames'
import { Button } from './ui/Button.tsx'
import { Text } from './ui/Text.tsx'
import styles from './ColorSelector.module.css'

interface ColorSelectorProps {
    selectedColor: string
    onColorChange: (color: string) => void
    eventColor?: string
}

export const ColorSelector: FC<ColorSelectorProps> = ({
    selectedColor,
    onColorChange,
    eventColor = '#000000',
}) => {
    const { t } = useTranslation()
    const colorOptions = [
        { label: t('qrCode.colorBlack'), color: '#000000' },
        { label: t('qrCode.colorWhite'), color: '#FFFFFF' },
        { label: t('qrCode.colorEvent'), color: eventColor },
    ]

    return (
        <div className={styles.selector}>
            {/* biome-ignore lint/a11y/useSemanticElements: a <fieldset> can't be laid out like the group */}
            <div
                className={styles.options}
                role="group"
                aria-label={t('qrCode.colorSelection')}
            >
                {colorOptions.map(({ label, color }) => {
                    const isSelected = selectedColor === color
                    return (
                        <Button
                            key={label}
                            variant={isSelected ? 'contained' : 'text'}
                            className={styles.option}
                            aria-pressed={isSelected}
                            onClick={() => onColorChange(color)}
                        >
                            <span
                                className={styles.swatch}
                                style={{ backgroundColor: color }}
                            />
                            <Text
                                variant="body2"
                                as="span"
                                style={isSelected ? { color } : undefined}
                            >
                                {label}
                            </Text>
                        </Button>
                    )
                })}
            </div>
            <div>
                <input
                    className={styles.customColor}
                    type="color"
                    aria-label={t('qrCode.colorCustom')}
                    value={selectedColor}
                    onChange={(event) => onColorChange(event.target.value)}
                />
            </div>
        </div>
    )
}
