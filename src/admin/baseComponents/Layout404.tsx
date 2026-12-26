import { Box } from '@mui/material'
import Typography from '@mui/material/Typography'
import { Trans, useTranslation } from 'react-i18next'
import { NavLinkMui } from '../project/layout/NavLinkMui.tsx'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { keyframes, styled } from '@mui/material/styles'

// Every step is readable on the background of the page (3:1, large text)
const rainbow = keyframes({
    '100%,0%': {
        color: 'rgb(237, 0, 0)',
    },
    '8%': {
        color: 'rgb(204, 95, 0)',
    },
    '16%': {
        color: 'rgb(128, 128, 0)',
    },
    '25%': {
        color: 'rgb(71, 143, 0)',
    },
    '33%': {
        color: 'rgb(0, 145, 0)',
    },
    '41%': {
        color: 'rgb(0, 143, 71)',
    },
    '50%': {
        color: 'rgb(0, 137, 137)',
    },
    '58%': {
        color: 'rgb(0, 120, 245)',
    },
    '66%': {
        color: 'rgb(0, 0, 255)',
    },
    '75%': {
        color: 'rgb(127, 0, 255)',
    },
    '83%': {
        color: 'rgb(222, 0, 222)',
    },
    '91%': {
        color: 'rgb(235, 0, 117)',
    },
})

const QuatreCentQuatre = styled(Typography)({
    animation: `${rainbow} 2s step-start infinite`,
    '@media (prefers-reduced-motion: reduce)': {
        animation: 'none',
    },
})

const BackLink = styled(NavLinkMui)(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    color: '#555',
    '&:hover': {
        color: theme.palette.primary.main,
    },
}))

export const Layout404 = () => {
    const pathname = window.location.pathname
    const { t } = useTranslation()
    // Resolved outside JSX: inside NavLink children, t() would infer its
    // return type from NavLink's render-prop children type.
    const goToAdminLabel: string = t('layout.goToAdmin')

    return (
        <Box component="main" sx={{ padding: 4, bgcolor: '#eee' }}>
            <QuatreCentQuatre variant="h1">404</QuatreCentQuatre>

            <Typography>
                <Trans i18nKey="layout.404">
                    The requested URL {{ pathname }} was not found on this
                    server.
                </Trans>
            </Typography>

            <pre aria-hidden> ¯\_(ツ)_/¯</pre>

            <BackLink to={`/admin`}>
                <ArrowBackIcon fontSize="small" /> {goToAdminLabel}
            </BackLink>
        </Box>
    )
}
