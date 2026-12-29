import { useNavigate } from '../../utils/router'
import logo from '../../assets/logo-openfeedback-white.png'
import { HEX_COLORS } from '../../constants/colors'
import Avatar from '@mui/material/Avatar'
import IconButton from '@mui/material/IconButton'
import { signOut } from '../auth/authActions'
import PowerSettingsIcon from '@mui/icons-material/PowerSettingsNew'
import { useAppDispatch, useAppSelector } from '../../store'
import { getUserSelector } from '../auth/authSelectors'
import Typography from '@mui/material/Typography'
import Grid from '@mui/material/Grid'
import Box from '@mui/material/Box'
import { styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { websiteUrl } from '../utils/websiteUrl'
import { visuallyHidden } from '../../baseComponents/visuallyHidden'

const HeaderContainer = styled('header')({
    background: HEX_COLORS.RED_ORANGE,
    padding: 32,
    marginBottom: -300,
    minHeight: 300,
})

const Logo = styled('img')({
    width: 200,
})

const LeftGrid = styled(Grid)(({ theme }) => ({
    [theme.breakpoints.down('lg')]: {
        justifyContent: 'center',
        display: 'flex',
    },
}))

const RightGrid = styled(Grid)(({ theme }) => ({
    display: 'flex',
    justifyContent: 'flex-end',
    [theme.breakpoints.down('lg')]: {
        justifyContent: 'center',
        marginTop: 30,
    },
}))

const UserName = styled(Typography)({
    // Large enough to be readable on the orange
    fontSize: 19,
    fontWeight: 'bold',
    lineHeight: '40px',
    marginLeft: 12,
    marginRight: 12,
    color: 'white',
})

const LogoutButton = styled(IconButton)({
    top: -4,
    color: 'white',
})

export const RootHeader = () => {
    const navigate = useNavigate()
    const { t, i18n } = useTranslation()
    const dispatch = useAppDispatch()

    const user = useAppSelector(getUserSelector)

    // Only rendered once logged in (see Login)
    if (!user) {
        return null
    }

    const displayedUserName =
        user.displayName || (user.email?.split('@') || [''])[0]

    return (
        <HeaderContainer>
            <Typography component="h1" sx={visuallyHidden}>
                {t('root.title')}
            </Typography>
            <Grid container>
                <LeftGrid size={{ xs: 12, sm: 6 }}>
                    <Box
                        component="a"
                        href={websiteUrl('/', i18n.resolvedLanguage)}
                    >
                        <Logo src={logo} alt="open feedback logo" />
                    </Box>
                </LeftGrid>
                <RightGrid size={{ xs: 12, sm: 6 }}>
                    <Avatar alt={displayedUserName} src={user.photoURL} />
                    <UserName>{displayedUserName}</UserName>
                    <LogoutButton
                        edge="end"
                        aria-label={t('layout.signOut')}
                        onClick={() => dispatch(signOut(navigate))}
                        size="large"
                    >
                        <PowerSettingsIcon />
                    </LogoutButton>
                </RightGrid>
            </Grid>
        </HeaderContainer>
    )
}
