import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import EditIcon from '@mui/icons-material/Edit'
import RoomIcon from '@mui/icons-material/Room'
import CalendarIcon from '@mui/icons-material/CalendarToday'
import IconButton from '@mui/material/IconButton'
import Grid from '@mui/material/Grid'
import { OFListItem } from '../../baseComponents/layouts/OFListItem.tsx'
import { TalkListItemSpeakerList } from './TalkListItemSpeakerList.tsx'
import Chip from '@mui/material/Chip'
import { toEventDateTime } from './talkDateTime'
import Typography from '@mui/material/Typography'
import { FOCUS_AFTER_REMOVAL } from '../../utils/focusAfterRemoval'
import { DeleteTalkButton } from './DeleteTalkButton.tsx'
import type { SxProps, Theme } from '@mui/material/styles'
import type { SpeakersMap, Talk } from '../../../core/models'

/** Cell padding: 12px on the right, and on top below the `xl` breakpoint. */
const cellSx: SxProps<Theme> = (theme) => ({
    paddingRight: '12px',
    [theme.breakpoints.down('xl')]: {
        paddingTop: '12px',
    },
})

export interface TalkListItemProps {
    item: Talk
    speakers: SpeakersMap
    onEdit: (talk: Talk) => void
    /** Returns true when the removal must not happen (e.g. read-only project). */
    isRemoveBlocked: () => boolean
    /** Takes the focus once the last talk is removed. */
    emptyListFocusRef: RefObject<HTMLElement | null>
    onSpeakerClicked: (speakerName: string) => void
}

export const TalkListItem = ({
    item,
    speakers,
    onEdit,
    isRemoveBlocked,
    emptyListFocusRef,
    onSpeakerClicked,
}: TalkListItemProps) => {
    const { t } = useTranslation()

    return (
        <OFListItem>
            <Grid size={{ xs: 12, sm: 4, lg: 6 }} sx={cellSx}>
                <Typography
                    sx={{ fontWeight: 'bold', wordBreak: 'break-word' }}
                >
                    {item.title}
                </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, lg: 2 }} sx={cellSx}>
                <TalkListItemSpeakerList
                    speakersIds={item.speakers}
                    speakers={speakers}
                    onSpeakerClicked={onSpeakerClicked}
                />
            </Grid>
            <Grid size={{ xs: 12, sm: 2, lg: 2 }} sx={cellSx}>
                {item.trackTitle && (
                    <Chip
                        icon={<RoomIcon />}
                        size="small"
                        label={item.trackTitle}
                        style={{
                            marginBottom: item.startTime ? 5 : 0,
                            marginRight: 5,
                        }}
                        variant="outlined"
                    />
                )}
                {item.startTime && (
                    <Chip
                        icon={<CalendarIcon />}
                        size="small"
                        label={toEventDateTime(item.startTime).toFormat(
                            't, cccc d'
                        )}
                        style={{ marginBottom: item.startTime ? 5 : 0 }}
                        variant="outlined"
                    />
                )}
            </Grid>
            <Grid size={{ xs: 12, sm: 2, lg: 2 }} sx={{ textAlign: 'right' }}>
                <IconButton
                    {...FOCUS_AFTER_REMOVAL}
                    aria-label={t('common.editItem', { name: item.title })}
                    onClick={() => onEdit(item)}
                    size="large"
                >
                    <EditIcon />
                </IconButton>

                <DeleteTalkButton
                    talk={item}
                    isBlocked={isRemoveBlocked}
                    emptyListFocusRef={emptyListFocusRef}
                />
            </Grid>
        </OFListItem>
    )
}
