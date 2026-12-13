import { Avatar } from '@mui/material'
import Typography from '@mui/material/Typography'
import Link from '@mui/material/Link'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import type { SxProps, Theme } from '@mui/material/styles'
import { SIZE_SMALL, type SpeakerSize } from './SpeakerList.tsx'

interface SpeakerItemProps {
    name: string
    photoUrl?: string
    socialProfil?: string
    size: SpeakerSize
}

export const SpeakerItem = ({
    name,
    photoUrl,
    socialProfil,
    size,
}: SpeakerItemProps) => {
    const { t } = useTranslation()
    const isSmall = size === SIZE_SMALL
    const isLinkable = !isSmall && socialProfil

    const speakerSx: SxProps<Theme> = (theme) => ({
        display: 'flex',
        alignItems: 'center',
        marginRight: '18px',
        paddingRight: '12px',
        transition: 'all 200ms',
        marginTop: isSmall ? '-4px' : '1px',
        '&:hover': {
            textDecoration: 'none',
            boxShadow: isLinkable
                ? `0 0 3px ${theme.palette.headerShadow}`
                : 'none',
            borderRadius: '20px 4px 4px 20px',
        },
    })

    const content = (
        <>
            <Avatar
                src={photoUrl}
                alt={`${t('speakerAvatar')} ${name}`}
                slotProps={{ img: { loading: 'lazy' } }}
                sx={{
                    marginRight: '13px',
                    height: isSmall ? '20px' : '40px',
                    width: isSmall ? '20px' : '40px',
                }}
            />
            <Typography
                color="textPrimary"
                sx={
                    isSmall
                        ? {
                              fontSize: '12px',
                              opacity: 0.7,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                          }
                        : {
                              fontSize: '15px',
                              opacity: 0.7,
                          }
                }
            >
                {name}
            </Typography>
        </>
    )

    return isLinkable ? (
        <Box
            sx={speakerSx}
            component={Link}
            href={isLinkable}
            target="_blank"
            title={isLinkable}
        >
            {content}
        </Box>
    ) : (
        <Box sx={speakerSx} component="div">
            {content}
        </Box>
    )
}
