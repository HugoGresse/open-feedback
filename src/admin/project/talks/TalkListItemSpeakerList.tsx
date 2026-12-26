import Chip, { chipClasses } from '@mui/material/Chip'
import Box from '@mui/material/Box'
import { DecorativeAvatar } from '../../baseComponents/DecorativeAvatar.tsx'
import { visuallyHidden } from '../../../baseComponents/visuallyHidden'
import Tooltip from '@mui/material/Tooltip'
import WarningIcon from '@mui/icons-material/Warning'
import { useTranslation } from 'react-i18next'
import type { SpeakersMap } from '../../../core/models'

const chipSx = {
    marginBottom: '4px',
    maxWidth: '100%',
    // MUI v6+ draws the avatar of a Chip in black, v5 in grey[700]
    [`& .${chipClasses.avatar}`]: { color: 'grey.700' },
}

export interface TalkListItemSpeakerListProps {
    speakers: SpeakersMap
    speakersIds?: string[]
    onSpeakerClicked: (speakerName: string) => void
}

export const TalkListItemSpeakerList = ({
    speakers,
    speakersIds,
    onSpeakerClicked,
}: TalkListItemSpeakerListProps) => {
    const { t } = useTranslation()

    if (!speakersIds) {
        return ''
    }

    return (
        <ul>
            {speakersIds.map((speakerId) => {
                const speaker = speakers[speakerId]
                return (
                    <Box
                        key={speakerId}
                        component="li"
                        sx={{ display: 'inline', listStyle: 'none' }}
                    >
                        {speaker ? (
                            <Chip
                                sx={chipSx}
                                label={speaker.name}
                                variant="outlined"
                                onClick={() => onSpeakerClicked(speaker.name)}
                                avatar={
                                    <DecorativeAvatar
                                        name={speaker.name}
                                        src={speaker.photoUrl}
                                    />
                                }
                            />
                        ) : (
                            <Tooltip
                                title={t('talks.speakerMissing')}
                                describeChild
                            >
                                <Chip
                                    label={
                                        <>
                                            {speakerId}
                                            <Box
                                                component="span"
                                                sx={visuallyHidden}
                                            >
                                                {', '}
                                                {t('talks.speakerMissing')}
                                            </Box>
                                        </>
                                    }
                                    variant="outlined"
                                    icon={<WarningIcon style={{ width: 20 }} />}
                                    sx={chipSx}
                                />
                            </Tooltip>
                        )}
                    </Box>
                )
            })}{' '}
        </ul>
    )
}
