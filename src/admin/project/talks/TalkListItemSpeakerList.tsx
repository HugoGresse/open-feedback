import Chip, { chipClasses } from '@mui/material/Chip'
import Avatar from '@mui/material/Avatar'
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
                if (speakers[speakerId]) {
                    return (
                        <Chip
                            sx={chipSx}
                            key={speakerId}
                            label={speakers[speakerId].name}
                            variant="outlined"
                            onClick={() =>
                                onSpeakerClicked(speakers[speakerId].name)
                            }
                            component="li"
                            avatar={
                                <Avatar
                                    alt={speakers[speakerId].name}
                                    src={speakers[speakerId].photoUrl}
                                />
                            }
                        />
                    )
                } else {
                    return (
                        <Tooltip
                            title={t('talks.speakerMissing')}
                            key={speakerId}
                        >
                            <Chip
                                label={speakerId}
                                variant="outlined"
                                icon={<WarningIcon style={{ width: 20 }} />}
                                sx={chipSx}
                            />
                        </Tooltip>
                    )
                }
            })}{' '}
        </ul>
    )
}
