import { type KeyboardEvent, type Ref, useRef } from 'react'
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import langMap from 'langmap'
import { useTranslation } from 'react-i18next'
import type { ScaleSettings } from '../../../../../functions/src/helpers/scaleVotes'
import { ScaleSymbol } from '../../../../feedback/talk/scale/ScaleSymbol.tsx'
import { getScaleSteps } from '../../../../feedback/talk/scale/scaleSteps'
import { isComposingKeyEvent } from '../../../../utils/isComposingKeyEvent'
import { OFInput } from '../../../baseComponents/form/input/OFInput.tsx'
import {
    changeScale,
    hasMissingLabel,
    SCALE_STEP_COUNTS,
    type ScaleBest,
    setScaleLabel,
} from './scaleSettings'
import { ScalePreview } from './ScalePreview.tsx'
import { useDefaultScaleLabels } from './useDefaultScaleLabels'

const LABEL_MAX_LENGTH = 60
/** The header of the page stays above what scrolls. */
const STICKY_HEADER_HEIGHT = 152

interface ScaleEditorProps {
    /** The id of the vote item, unique among the inputs. */
    id: string
    name: string | null
    scale: ScaleSettings
    /** The scale without the edits not saved yet, if there is one. */
    savedScale?: ScaleSettings
    languages: string[]
    chipColors?: string[]
    firstLabelRef?: Ref<HTMLInputElement>
    onChange: (scale: ScaleSettings) => void
    onEnterPressed: () => void
}

/** The settings of a scale, next to how attendees see it. */
export const ScaleEditor = ({
    id,
    name,
    scale,
    savedScale,
    languages,
    chipColors,
    firstLabelRef,
    onChange,
    onEnterPressed,
}: ScaleEditorProps) => {
    const { t } = useTranslation()
    const getDefaultLabels = useDefaultScaleLabels()
    const labelInputs = useRef<HTMLDivElement>(null)
    const earlierScales = useRef<ScaleSettings[]>([])
    const isMissingLabel = hasMissingLabel(scale)
    const isMissingName = !name?.trim()

    const changeTo = (change: Parameters<typeof changeScale>[1]) => {
        earlierScales.current.unshift(scale)
        onChange(
            changeScale(scale, change, getDefaultLabels, [
                ...earlierScales.current,
                ...(savedScale ? [savedScale] : []),
            ])
        )
    }

    const handleEnter = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter' || isComposingKeyEvent(event)) {
            return
        }
        event.preventDefault()
        const inputs = [
            ...(labelInputs.current?.querySelectorAll('input') ?? []),
        ]
        const nextInput = inputs[inputs.indexOf(event.currentTarget) + 1]
        if (nextInput) {
            nextInput.focus()
        } else {
            onEnterPressed()
        }
    }

    return (
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    md: 'minmax(0, 1fr) minmax(0, 375px)',
                },
                gap: 3,
                width: '100%',
                paddingTop: 2,
            }}
        >
            <div>
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: {
                            xs: 'minmax(0, 1fr)',
                            sm: 'repeat(2, minmax(0, 1fr))',
                        },
                        gap: 1.5,
                    }}
                >
                    <div>
                        <Typography
                            component="label"
                            variant="body2"
                            id={`${id}-best`}
                        >
                            {t('settingsVotingForm.scale.best')}
                        </Typography>
                        <Select<ScaleBest>
                            labelId={`${id}-best`}
                            id={`${id}-best-select`}
                            value={scale.best}
                            input={<OFInput />}
                            onChange={({ target }) =>
                                changeTo({ best: target.value as ScaleBest })
                            }
                        >
                            <MenuItem value="high">
                                {t('settingsVotingForm.scale.bestHigh')}
                            </MenuItem>
                            <MenuItem value="middle">
                                {t('settingsVotingForm.scale.bestMiddle')}
                            </MenuItem>
                        </Select>
                    </div>
                    <div>
                        <Typography
                            component="label"
                            variant="body2"
                            id={`${id}-steps`}
                        >
                            {t('settingsVotingForm.scale.stepCount')}
                        </Typography>
                        <Select<number>
                            labelId={`${id}-steps`}
                            id={`${id}-steps-select`}
                            value={scale.labels.length}
                            input={<OFInput />}
                            onChange={({ target }) =>
                                changeTo({ stepCount: Number(target.value) })
                            }
                        >
                            {SCALE_STEP_COUNTS.map((stepCount) => (
                                <MenuItem key={stepCount} value={stepCount}>
                                    {stepCount}
                                </MenuItem>
                            ))}
                        </Select>
                    </div>
                </Box>

                <FormControlLabel
                    sx={{ display: 'flex', marginTop: 1 }}
                    control={
                        <Switch
                            checked={!!scale.showLabels}
                            onChange={(_, showLabels) =>
                                onChange({ ...scale, showLabels })
                            }
                        />
                    }
                    label={t('settingsVotingForm.scale.showLabels')}
                />
                <Typography
                    variant="caption"
                    color="textSecondary"
                    component="p"
                >
                    {t('settingsVotingForm.scale.showLabelsHelp')}
                </Typography>

                <Typography variant="body2" sx={{ marginTop: 1.5 }}>
                    {t('settingsVotingForm.scale.labels')}
                </Typography>
                <Box
                    ref={labelInputs}
                    sx={{ display: 'grid', gap: 0.5, marginTop: 0.5 }}
                >
                    {getScaleSteps(scale).map(({ value, label, ...symbol }) => (
                        <Box
                            key={value}
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                    xs: 'minmax(0, 1fr)',
                                    sm: `repeat(${Math.min(languages.length + 1, 3)}, minmax(0, 1fr))`,
                                },
                                gap: 0.5,
                            }}
                        >
                            <OFInput
                                value={label}
                                inputRef={
                                    value === 1 ? firstLabelRef : undefined
                                }
                                required
                                error={!label.trim()}
                                inputProps={{
                                    'aria-label': t(
                                        'settingsVotingForm.scale.label',
                                        { step: value }
                                    ),
                                    'aria-describedby': isMissingLabel
                                        ? `${id}-error`
                                        : undefined,
                                    maxLength: LABEL_MAX_LENGTH,
                                }}
                                startAdornment={
                                    <InputAdornment
                                        position="start"
                                        aria-hidden="true"
                                        sx={{
                                            justifyContent: 'center',
                                            width: 40,
                                            marginRight: 0,
                                        }}
                                    >
                                        <ScaleSymbol
                                            value={value}
                                            {...symbol}
                                        />
                                    </InputAdornment>
                                }
                                onChange={({ target }) =>
                                    onChange(
                                        setScaleLabel(
                                            scale,
                                            value - 1,
                                            target.value
                                        )
                                    )
                                }
                                onKeyDown={handleEnter}
                            />
                            {languages.map((language) => (
                                <OFInput
                                    key={language}
                                    value={
                                        scale.languages?.[language]?.[
                                            value - 1
                                        ] ?? ''
                                    }
                                    // What attendees see until it is translated
                                    placeholder={label}
                                    inputProps={{
                                        'aria-label': `${t('settingsVotingForm.scale.label', { step: value })} (${langMap[language]?.nativeName ?? language})`,
                                        lang: language,
                                        maxLength: LABEL_MAX_LENGTH,
                                    }}
                                    startAdornment={
                                        <InputAdornment
                                            position="start"
                                            aria-hidden="true"
                                            sx={{
                                                marginLeft: 1.5,
                                                marginRight: 0,
                                            }}
                                        >
                                            {language}
                                        </InputAdornment>
                                    }
                                    onChange={({ target }) =>
                                        onChange(
                                            setScaleLabel(
                                                scale,
                                                value - 1,
                                                target.value,
                                                language
                                            )
                                        )
                                    }
                                    onKeyDown={handleEnter}
                                />
                            ))}
                        </Box>
                    ))}
                </Box>
                {(isMissingLabel || isMissingName) && (
                    <FormHelperText error id={`${id}-error`}>
                        {t(
                            isMissingLabel
                                ? 'settingsVotingForm.scale.labelRequired'
                                : 'settingsVotingForm.scale.nameRequired'
                        )}
                    </FormHelperText>
                )}

                <FormControlLabel
                    sx={{ display: 'flex' }}
                    control={
                        <Switch
                            checked={!!scale.notApplicable}
                            onChange={(_, notApplicable) =>
                                onChange({ ...scale, notApplicable })
                            }
                        />
                    }
                    label={t('settingsVotingForm.scale.notApplicable')}
                />
            </div>
            {/* Stays on screen while the settings scroll, above them on a phone */}
            <Box
                sx={{
                    position: { md: 'sticky' },
                    top: STICKY_HEADER_HEIGHT + 16,
                    alignSelf: 'start',
                    order: { xs: -1, md: 0 },
                }}
            >
                <ScalePreview
                    name={name}
                    scale={scale}
                    chipColors={chipColors}
                />
            </Box>
        </Box>
    )
}
