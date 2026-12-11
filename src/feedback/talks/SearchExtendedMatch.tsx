import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import { grey } from '@mui/material/colors'
import Grid from '@mui/material/Grid'
import { TalksItem } from './TalksItem.tsx'
import type { Talk, Vote } from '../../core/models'

interface SearchExtendedMatchProps {
    talks: Talk[]
    /** The user votes keyed by talk id. */
    userTalkVote: Record<string, Vote>
}

export const SearchExtendedMatch = ({
    talks,
    userTalkVote,
}: SearchExtendedMatchProps) => {
    const { t } = useTranslation()

    if (talks.length === 0) {
        return null
    }

    return (
        <Box
            sx={(theme) => ({
                padding: '16px',
                borderRadius: '4px',
                marginTop: '32px',
                backgroundColor:
                    theme.palette.mode === 'dark'
                        ? theme.palette.background.paper
                        : grey[100],
            })}
        >
            {
                <Typography color="textPrimary">
                    {t('searchExtendedMatch')}
                </Typography>
            }

            <Grid container spacing={2} sx={{ transform: 'scale(0.9)' }}>
                {talks.map((talk, key) => (
                    <TalksItem
                        key={key}
                        talk={talk}
                        userVote={userTalkVote[talk.id]}
                    />
                ))}
            </Grid>
        </Box>
    )
}
