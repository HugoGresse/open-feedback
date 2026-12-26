import { COLORS } from '../../../constants/colors'
import logo from '../../../assets/logo-openfeedback-color&white.png'
import { useAppDispatch, useAppSelector } from '../../../store'
import type { DrawerToggleHandler } from './ProjectLayout.tsx'
import { getUserSelector } from '../../auth/authSelectors'
import { signOut } from '../../auth/authActions'
import { createTheme } from '@mui/material'
import {
    ThemeProvider,
    StyledEngineProvider,
    styled,
    type SxProps,
    type Theme,
} from '@mui/material/styles'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import { listItemIconClasses } from '@mui/material/ListItemIcon'
import Divider from '@mui/material/Divider'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import Avatar from '@mui/material/Avatar'
import ListSubheader from '@mui/material/ListSubheader'
import EventNoteIcon from '@mui/icons-material/EventNote'
import ExploreIcon from '@mui/icons-material/Explore'
import HowToVoteIcon from '@mui/icons-material/HowToVote'
import PeopleIcon from '@mui/icons-material/People'
import PowerSettingsIcon from '@mui/icons-material/PowerSettingsNew'
import RecordVoiceOverIcon from '@mui/icons-material/RecordVoiceOver'
import SettingsIcon from '@mui/icons-material/Settings'
import SlideshowIcon from '@mui/icons-material/Slideshow'
import CommentIcon from '@mui/icons-material/Comment'
import ExtensionIcon from '@mui/icons-material/Extension'
import IconButton from '@mui/material/IconButton'
import { OFMenuItem } from './OFMenuItem.tsx'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import { RoutingMap } from '../../RoutingMap'
import Drawer, { drawerClasses } from '@mui/material/Drawer'
import { Link } from 'wouter'
import { useNavigate } from '../../../utils/router'
import { useTranslation } from 'react-i18next'
import { useOSSSponsors } from '../../../baseComponents/useOSSSponsors'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'

const innerTheme = createTheme({
    palette: {
        mode: 'dark',
    },
})

const StyledDrawer = styled(Drawer)({
    [`& .${drawerClasses.paper}`]: {
        position: 'relative',
        width: 270,
    },
})

const Container = styled('aside')({
    display: 'flex',
    flexDirection: 'column',
    background: COLORS.ADMIN_BACKGROUND,
    height: '100vh',
    minWidth: '220px',
    // `&&`: the active entry stays orange when hovered or focused. JSS used
    // to win this tie by being injected after MUI's own styles.
    '&& .active': {
        background: COLORS.ADMIN_PRIMARY,
    },
})

// sx: lengths as strings, so that they are not multiplied by the theme
// spacing or shape.borderRadius
const listSx: SxProps<Theme> = {
    padding: '15px',
    '& > a': {
        borderRadius: '2px',
    },
}

// The menu lists also set the width of their OFMenuItem icons
const menuListSx: SxProps<Theme> = {
    ...listSx,
    [`& .${listItemIconClasses.root}`]: {
        minWidth: '40px',
    },
}

const Logo = styled('img')({
    width: '80%',
    maxWidth: 170,
    marginTop: 10,
    marginBottom: 10,
})

export interface SideBarProps {
    baseUrl: string
    drawerOpen: boolean
    toggleDrawer: DrawerToggleHandler
    isMobile: boolean
}

export const SideBar = ({
    baseUrl,
    drawerOpen,
    toggleDrawer,
    isMobile,
}: SideBarProps) => {
    const dispatch = useAppDispatch()
    const navigate = useNavigate()
    const { t } = useTranslation()

    const sponsors = useOSSSponsors()

    const user = useAppSelector(getUserSelector)
    const selectedProjectId = useAppSelector(getSelectedProjectIdSelector)

    // The project layout is only rendered for a logged-in user
    const displayedUserName =
        user?.displayName || (user?.email?.split('@') || [''])[0]

    return (
        <StyledEngineProvider injectFirst>
            <ThemeProvider theme={innerTheme}>
                <StyledDrawer
                    variant={isMobile ? 'temporary' : 'persistent'}
                    open={drawerOpen}
                    onClose={(event) => toggleDrawer(event)}
                    anchor="left"
                    slotProps={{
                        // A dialog, on mobile only
                        paper: isMobile
                            ? { 'aria-label': t('layout.sidebar.label') }
                            : undefined,
                    }}
                >
                    <Container aria-label={t('layout.sidebar.label')}>
                        <List component="div">
                            <ListItem
                                component="div"
                                sx={{ justifyContent: 'center' }}
                            >
                                <Link to="/admin/">
                                    <Logo src={logo} alt="open feedback logo" />
                                </Link>
                            </ListItem>
                            <Divider />
                        </List>

                        <List
                            component="nav"
                            aria-label={t('layout.sidebar.mainMenu')}
                            sx={menuListSx}
                            onClick={(event) => toggleDrawer(event)}
                            subheader={
                                <ListSubheader
                                    component="div"
                                    sx={{ background: 'transparent' }}
                                >
                                    {t('layout.sidebar.data')}
                                </ListSubheader>
                            }
                        >
                            <OFMenuItem
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.dashboard.url}`}
                                icon={<ExploreIcon />}
                                text={t(RoutingMap.dashboard.i18key)}
                            />
                            <OFMenuItem
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.talks.url}`}
                                text={t(RoutingMap.talks.i18key)}
                                icon={<SlideshowIcon />}
                            />
                            <OFMenuItem
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.speakers.url}`}
                                icon={<RecordVoiceOverIcon />}
                                text={t(RoutingMap.speakers.i18key)}
                            />
                            <OFMenuItem
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.moderation.url}`}
                                icon={<CommentIcon />}
                                text={t(RoutingMap.moderation.i18key)}
                            />
                        </List>
                        <Divider />

                        <List
                            component="nav"
                            aria-label={t('layout.sidebar.settingsMenu')}
                            sx={menuListSx}
                            onClick={(event) => toggleDrawer(event)}
                            subheader={
                                <ListSubheader
                                    component="div"
                                    sx={{ background: 'transparent' }}
                                >
                                    {t('layout.sidebar.settings')}
                                </ListSubheader>
                            }
                        >
                            <OFMenuItem
                                text={t(RoutingMap.settingEvent.i18key)}
                                icon={<EventNoteIcon />}
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.settingEvent.url}`}
                            />
                            <OFMenuItem
                                text={t(RoutingMap.settingVotingform.i18key)}
                                icon={<HowToVoteIcon />}
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.settingVotingform.url}`}
                            />
                            <OFMenuItem
                                text={t(RoutingMap.settingSetup.i18key)}
                                icon={<SettingsIcon />}
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.settingSetup.url}`}
                            />
                            <OFMenuItem
                                text={t(RoutingMap.settingUsers.i18key)}
                                icon={<PeopleIcon />}
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.settingUsers.url}`}
                            />
                            <OFMenuItem
                                text={t(RoutingMap.settingIntegration.i18key)}
                                icon={<ExtensionIcon />}
                                to={`${baseUrl}/${selectedProjectId}${RoutingMap.settingIntegration.url}`}
                            />
                        </List>
                        <Divider />

                        <List component="div" sx={{ marginTop: 'auto' }}>
                            <Box sx={listSx}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        borderRadius: 2,
                                        padding: 2,
                                        marginBottom: 2,
                                        justifyContent: 'center',
                                        color: '#999',
                                        backgroundImage: `url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' stroke='%23555' stroke-width='3' stroke-dasharray='4%2c 8' stroke-dashoffset='0' stroke-linecap='square'/%3e%3c/svg%3e")`,
                                        ':hover': {
                                            filter: 'brightness(150%)',
                                        },
                                    }}
                                    component="a"
                                    target="_blank"
                                    href="https://github.com/sponsors/HugoGresse"
                                >
                                    <Typography>
                                        {t('common.becomeSponsor')}
                                    </Typography>
                                </Box>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        justifyContent: 'space-evenly',
                                    }}
                                >
                                    {sponsors.map((sponsor) => (
                                        <Box
                                            component="a"
                                            href={sponsor.website}
                                            target="_blank"
                                            key={sponsor.name}
                                            onClick={() => {
                                                fetch(sponsor.tracking)
                                            }}
                                            sx={{
                                                ':hover': { opacity: 0.4 },
                                            }}
                                        >
                                            <img
                                                src={
                                                    sponsor.logoDark ||
                                                    sponsor.logo
                                                }
                                                alt={sponsor.name}
                                                style={{
                                                    height: 30,
                                                    borderRadius: 5,
                                                }}
                                            />
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                            {/* Since MUI v6, ListItem only makes room for its
                                secondary action when it gets it as a prop */}
                            <ListItem
                                component="div"
                                secondaryAction={
                                    <IconButton
                                        edge="end"
                                        aria-label={t('layout.signOut')}
                                        onClick={() =>
                                            dispatch(signOut(navigate))
                                        }
                                        size="large"
                                    >
                                        <PowerSettingsIcon />
                                    </IconButton>
                                }
                            >
                                <ListItemAvatar>
                                    <Avatar
                                        alt={displayedUserName}
                                        src={user?.photoURL}
                                    />
                                </ListItemAvatar>
                                <ListItemText
                                    slotProps={{
                                        primary: { color: 'textPrimary' },
                                    }}
                                    primary={displayedUserName}
                                />
                            </ListItem>
                        </List>
                    </Container>
                </StyledDrawer>
            </ThemeProvider>
        </StyledEngineProvider>
    )
}
