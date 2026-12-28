import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import LinearScaleIcon from '@mui/icons-material/LinearScale'
import { useTranslation } from 'react-i18next'
import type {
    ScaleResult,
    ScaleSettings,
} from '../../../../functions/src/helpers/scaleVotes'
import { HEX_COLORS } from '../../../constants/colors'
import { useAppSelector } from '../../../store'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import type { ScaleResults as ScaleResultsModel } from './dashboardSelectors'
import { TalkVotesList } from './utils/TalkVotesList.tsx'

const BARS_HEIGHT = 24

interface TalkResultProps {
    scale: ScaleSettings
    result: ScaleResult
}

/** The figure of a talk, above how its votes are spread over the steps. */
const TalkResult = ({
    scale: { labels, best },
    result: { counts, total, average, middleShare },
}: TalkResultProps) => {
    const { t, i18n } = useTranslation()
    const highestCount = Math.max(...counts)
    const spread = labels.map((label, index) => `${label}: ${counts[index]}`)

    return (
        <>
            {best === 'middle'
                ? (middleShare ?? 0).toLocaleString(i18n.resolvedLanguage, {
                      style: 'percent',
                  })
                : (average ?? 0).toLocaleString(i18n.resolvedLanguage, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                  })}
            <Box
                role="img"
                aria-label={spread.join(', ')}
                title={spread.join('\n')}
                sx={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'flex-end',
                    gap: '2px',
                    height: BARS_HEIGHT,
                    marginTop: 0.5,
                }}
            >
                {counts.map((count, index) => (
                    <Box
                        key={index}
                        sx={{
                            width: 8,
                            height: `max(2px, ${(count / highestCount) * 100}%)`,
                            borderRadius: '2px 2px 0 0',
                            bgcolor:
                                count > 0
                                    ? HEX_COLORS.RED_ORANGE
                                    : 'action.disabled',
                        }}
                    />
                ))}
            </Box>
            <Typography
                variant="caption"
                component="div"
                color="textSecondary"
                sx={{ whiteSpace: 'nowrap' }}
            >
                {t('dashboard.scaleVotes', { count: total })}
            </Typography>
        </>
    )
}

export interface ScaleResultsProps {
    results: ScaleResultsModel
    dinoStartDelay?: number
}

/** The talks by result on one scale of the voting form, the best first. */
export const ScaleResults = ({
    results: { name, scale, talks },
    dinoStartDelay,
}: ScaleResultsProps) => {
    const projectId = useAppSelector(getSelectedProjectIdSelector)
    const { t } = useTranslation()

    return (
        <TalkVotesList
            dataArray={talks}
            renderCount={({ result }) => (
                <TalkResult scale={scale} result={result} />
            )}
            countSize={3}
            loading={false}
            projectId={projectId}
            dinoStartDelay={dinoStartDelay}
            title={name}
            description={
                scale.best === 'middle'
                    ? t('dashboard.scaleMiddle', {
                          label: scale.labels[
                              Math.floor(scale.labels.length / 2)
                          ],
                      })
                    : t('dashboard.scaleAverage', {
                          total: scale.labels.length,
                      })
            }
            titleIcon={<LinearScaleIcon />}
        />
    )
}
