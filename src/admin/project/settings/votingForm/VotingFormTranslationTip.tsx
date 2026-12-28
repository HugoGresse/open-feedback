import { Typography } from '@mui/material'
import { styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import TranslateIcon from '@mui/icons-material/Translate'
import { NavLinkMui } from '../../layout/NavLinkMui.tsx'
import { useParams } from 'wouter'
import { HEX_COLORS } from '../../../../constants/colors'
import { ROUTE_EVENT_BASE, RoutingMap } from '../../../RoutingMap'

const TitleIcon = styled(TranslateIcon)({
    top: 4,
    position: 'relative',
})

const Text = styled(Typography)({
    color: HEX_COLORS.GRAY,
    fontWeight: 'bold',
    width: '100%',
    textAlign: 'center',
    padding: '0px 8px 16px',
})

const Link = styled(NavLinkMui)(({ theme }) => ({
    color: '#555',
    textDecoration: 'underline',
    '&:hover': {
        color: theme.palette.primary.main,
    },
}))

export const VotingFormTranslationTip = () => {
    const { t } = useTranslation()
    // Rendered under the /admin/event/:projectId/ routes
    const { projectId } = useParams<{ projectId: string }>()

    return (
        <Text variant="body1">
            <TitleIcon />
            {t('settingsVotingForm.tipLanguagesContent')}
            <Link
                to={`${ROUTE_EVENT_BASE}/${projectId}${RoutingMap.settingSetup.url}`}
            >
                {t('settingsSetup.settings')}
            </Link>
        </Text>
    )
}
