import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import IconButton from '@mui/material/IconButton'
import { OFListItem } from '../../baseComponents/layouts/OFListItem.tsx'
import Grid from '@mui/material/Grid'
import { useTranslation } from 'react-i18next'
import { DecorativeAvatar } from '../../baseComponents/DecorativeAvatar.tsx'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'
import { FOCUS_AFTER_REMOVAL } from '../../utils/focusAfterRemoval'
import type { Speaker } from '../../../core/models'

/** Flex cell, padding: 12px on the right, and on top below the `xl` breakpoint. */
const cellSx: SxProps<Theme> = (theme) => ({
    display: 'flex',
    paddingRight: '12px',
    [theme.breakpoints.down('xl')]: {
        paddingTop: '12px',
    },
})

export interface SpeakerListItemProps {
    speaker: Speaker
    onEdit: (speaker: Speaker) => void
    onRemove: (speaker: Speaker, button: HTMLButtonElement) => void
}

export const SpeakerListItem = ({
    speaker,
    onEdit,
    onRemove,
}: SpeakerListItemProps) => {
    const { t } = useTranslation()

    return (
        <OFListItem>
            <Grid size={{ xs: 12, sm: 10 }} sx={cellSx}>
                <DecorativeAvatar
                    name={speaker.name}
                    src={speaker.photoUrl}
                    style={{ marginRight: 12, marginTop: 2 }}
                />
                <Typography style={{ fontWeight: 600, lineHeight: '40px' }}>
                    {speaker.name}
                </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }} sx={{ textAlign: 'right' }}>
                <IconButton
                    {...FOCUS_AFTER_REMOVAL}
                    aria-label={t('common.editItem', { name: speaker.name })}
                    onClick={() => onEdit(speaker)}
                    size="large"
                >
                    <EditIcon />
                </IconButton>

                <IconButton
                    aria-label={t('common.deleteItem', { name: speaker.name })}
                    onClick={(event) => onRemove(speaker, event.currentTarget)}
                    size="large"
                >
                    <DeleteIcon />
                </IconButton>
            </Grid>
        </OFListItem>
    )
}
