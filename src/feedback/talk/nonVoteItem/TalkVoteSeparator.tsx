import Grid from '@mui/material/Grid'
import { styled } from '@mui/material/styles'

const Separator = styled('hr')(({ theme }) => ({
    borderColor: theme.palette.divider,
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(2),
}))

export const TalkVoteSeparator = () => {
    return (
        <Grid item xs={12} data-testid="VoteItem">
            <Separator />
        </Grid>
    )
}
