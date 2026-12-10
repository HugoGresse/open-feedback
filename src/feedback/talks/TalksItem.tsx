import Grid from '@mui/material/Grid'
import Paper from '@mui/material/Paper'
import { Link } from 'react-router-dom'
import { getSpeakersListSelector } from '../../core/speakers/speakerSelectors'
import { SpeakerList } from '../speaker/SpeakerList.tsx'
import { getDateFromStartTime } from '../../core/talks/talksUtils'
import { getProjectIdSelector } from '../project/projectSelectors'
import { darken, lighten, styled, Typography } from '@mui/material'
import { useAppSelector } from '../../store'
import { useTranslation } from 'react-i18next'
import type { Talk, Vote } from '../../core/models'

const TalkLink = styled(Link)({
    display: 'block',
})

interface TalksItemProps {
    talk: Talk
    /** A vote of the user on the talk. */
    userVote?: Vote
}

export const TalksItem = ({ talk, userVote }: TalksItemProps) => {
    const { t } = useTranslation()
    const speakersEntities = useAppSelector(getSpeakersListSelector)
    const currentProjectId = useAppSelector(getProjectIdSelector)

    const speakers =
        talk.speakers &&
        talk.speakers.map((speakerId) => speakersEntities[speakerId])
    const date = getDateFromStartTime(talk.startTime)
    return (
        <Grid
            item
            xs={12}
            sm={6}
            md={4}
            className="talk"
            sx={{ margin: '-1px' }}
        >
            <TalkLink
                to={`/${currentProjectId}/${date}/${talk.id}`}
                title={t('talks.vote') + talk.title}
            >
                <Paper
                    sx={(theme) => ({
                        padding: theme.spacing(2),
                        textAlign: 'center',
                        fontSize: '17px',
                        boxShadow: 'none',
                        borderRadius: '0',
                        backgroundColor: theme.palette.background.default,
                        color: theme.palette.text.secondary,
                        border: '1px solid ' + theme.palette.grey[300],
                        height: '150px',
                        boxSizing: 'border-box',
                        '&:hover': {
                            backgroundColor:
                                theme.palette.mode === 'dark'
                                    ? lighten(
                                          theme.palette.background.default,
                                          0.2
                                      )
                                    : darken(
                                          theme.palette.background.default,
                                          0.05
                                      ),
                            cursor: 'pointer',
                        },
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        transition: 'all 200ms ease-out',
                        opacity: userVote ? 0.5 : undefined,
                    })}
                >
                    <Typography
                        color="textPrimary"
                        sx={{
                            wordBreak: 'break-word',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                        }}
                    >
                        {talk.title}
                    </Typography>
                    {speakers && (
                        <SpeakerList speakers={speakers} size="small" />
                    )}
                </Paper>
            </TalkLink>
        </Grid>
    )
}
