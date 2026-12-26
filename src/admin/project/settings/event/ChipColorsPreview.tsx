import { memo, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { BooleanVoteButton } from '../../../../feedback/talk/boolean/BooleanVoteButton.tsx'
import { FeedbackTheme } from '../../../../feedback/FeedbackTheme.tsx'
import styles from './ChipColorsPreview.module.css'

const colorSchemes = ['light', 'dark'] as const

// otherVotes: votes from other attendees, before the admin own vote
const initialItems = [
    {
        nameKey: 'settingsEvent.chipColorsPreviewItem1',
        otherVotes: 4,
        voted: false,
    },
    {
        nameKey: 'settingsEvent.chipColorsPreviewItem2',
        otherVotes: 11,
        voted: true,
    },
]

interface ChipColorsPreviewProps {
    /** Hex colors without `#`. */
    chipColors?: string[]
}

/**
 * Boolean votes rendered with the feedback app components and themes (light
 * and dark), so the chip colors can be checked while editing them.
 * Memoized: it does not depend on the rest of the surrounding form.
 */
export const ChipColorsPreview = memo(
    ({ chipColors }: ChipColorsPreviewProps) => {
        const { t } = useTranslation()
        const [items, setItems] = useState(initialItems)

        const toggle = (nameKey: string) =>
            setItems((current) =>
                current.map((item) =>
                    item.nameKey === nameKey
                        ? { ...item, voted: !item.voted }
                        : item
                )
            )

        return (
            <Box sx={{ paddingTop: 1 }}>
                <Typography variant="caption" color="textSecondary">
                    {t('settingsEvent.chipColorsPreview')}
                </Typography>
                <Box
                    sx={{
                        display: 'grid',
                        // Side by side only when the column fits both themes
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(170px, 1fr))',
                        gap: 1,
                        marginTop: 0.5,
                    }}
                >
                    {colorSchemes.map((colorScheme) => (
                        <FeedbackTheme
                            key={colorScheme}
                            colorScheme={colorScheme}
                            className={styles.votes}
                        >
                            {items.map((item) => (
                                <BooleanVoteButton
                                    key={item.nameKey}
                                    name={t(item.nameKey)}
                                    isSelected={item.voted}
                                    voteResult={
                                        item.otherVotes + Number(item.voted)
                                    }
                                    chipColors={chipColors}
                                    onClick={() => toggle(item.nameKey)}
                                />
                            ))}
                        </FeedbackTheme>
                    ))}
                </Box>
            </Box>
        )
    }
)
