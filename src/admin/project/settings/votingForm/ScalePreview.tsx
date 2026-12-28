import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { I18nextProvider, useTranslation } from 'react-i18next'
import {
    SCALE_NOT_APPLICABLE,
    type ScaleSettings,
    type ScaleValue,
} from '../../../../../functions/src/helpers/scaleVotes'
import { FeedbackTheme } from '../../../../feedback/FeedbackTheme.tsx'
import { ScaleVote } from '../../../../feedback/talk/scale/ScaleVote.tsx'
import { i18n as feedbackI18n } from '../../../../feedback/translations/i18n'
import styles from './ScalePreview.module.css'

/** Votes of other attendees, by number of steps. */
const SAMPLE_VOTES: Record<number, number[]> = {
    3: [4, 9, 6],
    5: [2, 4, 9, 7, 3],
    7: [1, 2, 4, 9, 6, 4, 1],
}

interface ScalePreviewProps {
    name: string | null
    scale: ScaleSettings
    chipColors?: string[]
}

/** The scale rendered with the component of the feedback app, ready to try. */
export const ScalePreview = ({
    name,
    scale,
    chipColors,
}: ScalePreviewProps) => {
    const { t } = useTranslation()
    const [answer, setAnswer] = useState<ScaleValue>()
    const sampleVotes = [
        ...(SAMPLE_VOTES[scale.labels.length] ?? []).map(
            (count, index): [ScaleValue, number] => [index + 1, count]
        ),
        [SCALE_NOT_APPLICABLE, 2] as [ScaleValue, number],
    ]
    const votes = Object.fromEntries(
        sampleVotes.map(([choice, count]) => [
            choice,
            count + Number(choice === answer),
        ])
    )

    return (
        <Box data-testid="ScalePreview">
            <Typography variant="caption" color="textSecondary">
                {t('settingsVotingForm.scale.preview')}
            </Typography>
            <FeedbackTheme colorScheme="light" className={styles.preview}>
                <I18nextProvider i18n={feedbackI18n}>
                    <ScaleVote
                        name={name || t('settingsVotingForm.scale.noName')}
                        scale={scale}
                        value={answer}
                        votes={votes}
                        chipColors={chipColors}
                        onChange={(value) => setAnswer(value ?? undefined)}
                    />
                </I18nextProvider>
            </FeedbackTheme>
        </Box>
    )
}
