import Box from '@mui/material/Box'
import { SpeakerList } from '../speaker/SpeakerList.tsx'
import { useTheme } from '@mui/material'
import Typography from '@mui/material/Typography'
import { useQuery } from '../../utils/useQuery'
import { useAppSelector } from '../../store'
import {
    getProjectSelector,
    isFullDatesDisplayedSelector,
} from '../project/projectSelectors'
import { QRCodeButton } from '../../baseComponents/QRCodeButton'
import type { Speaker, Talk } from '../../core/models'
import { formatTalkDateTime } from './formatTalkDateTime'

interface TalkHeaderProps {
    talk: Talk
    speakers: Speaker[]
}

export const TalkHeader = ({ talk, speakers }: TalkHeaderProps) => {
    const theme = useTheme()
    // The talk page is only rendered once the project is loaded
    const project = useAppSelector(getProjectSelector)!
    const hideHeader = useQuery().get('hideHeader')
    const displayFullDates = useAppSelector(isFullDatesDisplayedSelector)

    if (hideHeader && hideHeader === 'true') {
        return <Box height={2}></Box>
    }

    return (
        <Box
            display="flex"
            gap={2}
            marginBottom={4}
            justifyContent="space-between"
            alignItems="flex-start"
        >
            <Box>
                <Typography
                    variant="h2"
                    color="textPrimary"
                    sx={{ wordBreak: 'break-word' }}
                >
                    {talk.title}
                    <Box
                        color={theme.palette.textDimmed}
                        fontSize={20}
                        marginLeft={1}
                        component="span"
                    >
                        {talk.tags &&
                            talk.tags.map((tag, key) => (
                                <span key={key}>#{tag} </span>
                            ))}
                    </Box>
                </Typography>
                <Box
                    fontSize={16}
                    color={theme.palette.textDimmed}
                    marginBottom={2}
                >
                    {formatTalkDateTime(
                        talk.startTime,
                        talk.endTime,
                        displayFullDates
                    )}
                </Box>
                <SpeakerList speakers={speakers} />
            </Box>
            <QRCodeButton
                url={document.location.href}
                fileName={talk.title.trim() + '-qr-code-openfeedback'}
                logo={project.logoSmall}
                eventColor={
                    project.chipColors ? project.chipColors[0] : undefined
                }
            />
        </Box>
    )
}
