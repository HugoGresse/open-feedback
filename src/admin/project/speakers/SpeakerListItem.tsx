import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import IconButton from '@mui/material/IconButton'
import { OFListItem } from '../../baseComponents/layouts/OFListItem.tsx'
import Grid from '@mui/material/Grid'
import Avatar from '@mui/material/Avatar'
import { Box } from '@mui/material'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'
import type { Speaker } from '../../../core/models'

/** Cell padding: 12px on the right, and on top below the `xl` breakpoint. */
const cellSx: SxProps<Theme> = (theme) => ({
    paddingRight: '12px',
    [theme.breakpoints.down('xl')]: {
        paddingTop: '12px',
    },
})

export interface SpeakerListItemProps {
    speaker: Speaker
    onEdit: (speaker: Speaker) => void
    onRemove: (speaker: Speaker) => void
}

export const SpeakerListItem = ({
    speaker,
    onEdit,
    onRemove,
}: SpeakerListItemProps) => {
    return (
        <OFListItem>
            <Grid
                item
                xs={12}
                sm={10}
                sx={cellSx}
                component={Box}
                display="flex"
            >
                <Avatar
                    alt={speaker.name}
                    src={speaker.photoUrl}
                    style={{ marginRight: 12, marginTop: 2 }}
                />
                <Typography style={{ fontWeight: 600, lineHeight: '40px' }}>
                    {speaker.name}
                </Typography>
            </Grid>
            <Grid item xs={12} sm={2} sx={{ textAlign: 'right' }}>
                <IconButton
                    aria-label="edit"
                    onClick={() => onEdit(speaker)}
                    size="large"
                >
                    <EditIcon />
                </IconButton>

                <IconButton
                    aria-label="delete"
                    onClick={() => onRemove(speaker)}
                    size="large"
                >
                    <DeleteIcon />
                </IconButton>
            </Grid>
        </OFListItem>
    )
}
