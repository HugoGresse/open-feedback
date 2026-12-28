import { useState, type MouseEvent } from 'react'
import { COLORS } from '../../../constants/colors'
import { useAppDispatch, useAppSelector } from '../../../store'
import { createTheme, Grid, useTheme } from '@mui/material'
import {
    ThemeProvider,
    StyledEngineProvider,
    styled,
    type Theme,
} from '@mui/material/styles'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import ArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import EyeIcon from '@mui/icons-material/RemoveRedEyeOutlined'
import MenuItem from '@mui/material/MenuItem'
import {
    getSelectedProjectIdSelector,
    getSelectedProjectSelector,
    getSortedProjectsSelector,
} from '../core/projectSelectors'
import Button from '@mui/material/Button'
import Menu from '@mui/material/Menu'
import { RoutingMap } from '../../RoutingMap'
import { useLocation } from 'wouter'
import { useNavigate } from '../../../utils/router'
import useMediaQuery from '@mui/material/useMediaQuery'
import IconButton, { iconButtonClasses } from '@mui/material/IconButton'
import MenuIcon from '@mui/icons-material/Menu'
import { useTranslation } from 'react-i18next'
import { redirectToProject } from '../utils/redirectToProject'
import useScrollTrigger from '@mui/material/useScrollTrigger'
import { Translate } from './Translate.tsx'
import { Help } from './Help.tsx'
import { getProjects } from '../core/actions/getProjects'
import { getOrganizations } from '../../organization/core/actions/getOrganizations'
import { getSelectedOrganizationSelector } from '../../organization/core/organizationSelectors'
import { QRCodeDialog } from '../../../baseComponents/QRCodeDialog'
import { plainThemeVariables } from '../../baseComponents/plainThemeVariables'
import QrCodeIcon from '@mui/icons-material/QrCode'
import type { DrawerToggleHandler } from './ProjectLayout.tsx'

const innerTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#fff',
            contrastText: '#fff',
        },
    },
})

const StyledAppBar = styled(AppBar, {
    shouldForwardProp: (prop) => prop !== 'noShadow',
})<{ noShadow: boolean }>(({ noShadow }) => ({
    background: COLORS.RED_ORANGE,
    // Hides the AppBar elevation until the content is scrolled
    ...(noShadow && { boxShadow: 'none' }),
}))

const TopHeader = styled(Grid)({
    marginTop: 20,
    marginBottom: 20,
})

// The help and QR code icon buttons
const TopRight = styled(Grid)({
    textAlign: 'right',
    [`& > .${iconButtonClasses.root}`]: {
        '&:hover': {
            background: COLORS.ADMIN_BACKGROUND,
            filter: 'brightness(150%)',
        },
        minWidth: 0,
        lineHeight: 1,
    },
})

const ChangeEventButton = styled(Button)({
    textTransform: 'none',
    color: COLORS.WHITE,
    // Large enough to be readable on the orange
    fontSize: 19,
    fontWeight: 'bold',
    lineHeight: 1.4,
    '&:hover': {
        background: 'rgba(0, 0, 0, 0.12)',
    },
})

export interface HeaderProps {
    /** The scrolling element, the window when not set yet. */
    refTarget?: HTMLElement
    toggleDrawer: DrawerToggleHandler
}

export const Header = ({ refTarget, toggleDrawer }: HeaderProps) => {
    const [pathname] = useLocation()
    const dispatch = useAppDispatch()
    const selectedProjectId = useAppSelector(getSelectedProjectIdSelector)
    const selectedProject = useAppSelector(getSelectedProjectSelector)
    const projects = useAppSelector(getSortedProjectsSelector)
    const selectedOrganization = useAppSelector(getSelectedOrganizationSelector)
    const { t } = useTranslation()
    const navigate = useNavigate()

    const [anchorEventSelect, setAnchorEventSelect] = useState<Element | null>(
        null
    )
    const [qrCodeDialogOpen, setQRCodeDialogOpen] = useState(false)
    const trigger = useScrollTrigger({ target: refTarget || window })
    const triggerScrollShadow = useScrollTrigger({
        target: refTarget || window,
        disableHysteresis: true,
    })

    const onProjectSelectedChange = (projectId: string) => {
        redirectToProject(selectedProjectId, projectId, navigate)
        setAnchorEventSelect(null)
    }

    const handleChangeEventMenuOpen = (
        event: MouseEvent<HTMLButtonElement>
    ) => {
        setAnchorEventSelect(event.currentTarget)
    }

    const handleMenuClose = () => {
        setAnchorEventSelect(null)
    }

    const getTitle = (pathname: string) => {
        return (Object.keys(RoutingMap) as (keyof typeof RoutingMap)[])
            .filter((key) => {
                return pathname.includes(RoutingMap[key].url)
            })
            .map((key) => t(RoutingMap[key].i18key))
    }

    // Was <Hidden mdUp>: the drawer toggle only shows below md
    const theme = useTheme()
    const isMdUp = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), {
        noSsr: true,
    })

    const menuId = 'primary-project-selection-menu'
    const eventName =
        selectedProject &&
        selectedProject.name +
            (selectedOrganization ? ` (${selectedOrganization.name})` : '')

    return (
        <>
            <StyledEngineProvider injectFirst>
                <ThemeProvider theme={innerTheme}>
                    <Translate in={!trigger}>
                        <StyledAppBar
                            position="sticky"
                            noShadow={!triggerScrollShadow}
                        >
                            <Toolbar>
                                <Grid container sx={{ width: '100%' }}>
                                    <TopHeader size={12}>
                                        <Grid
                                            container
                                            sx={{
                                                justifyContent: 'space-between',
                                            }}
                                        >
                                            <Grid size={{ xs: 12, sm: 7 }}>
                                                {!isMdUp && (
                                                    <IconButton
                                                        aria-label={t(
                                                            'layout.openMenu'
                                                        )}
                                                        onClick={(event) =>
                                                            toggleDrawer(event)
                                                        }
                                                        size="large"
                                                    >
                                                        <MenuIcon />
                                                    </IconButton>
                                                )}

                                                {selectedProject && (
                                                    <ChangeEventButton
                                                        aria-label={`${eventName}, ${t('layout.changeEvent')}`}
                                                        aria-controls={menuId}
                                                        aria-expanded={
                                                            !!anchorEventSelect
                                                        }
                                                        aria-haspopup="menu"
                                                        onClick={(event) =>
                                                            handleChangeEventMenuOpen(
                                                                event
                                                            )
                                                        }
                                                    >
                                                        {eventName}
                                                        <ArrowDownIcon
                                                            sx={{
                                                                marginLeft:
                                                                    '10px',
                                                            }}
                                                        />
                                                    </ChangeEventButton>
                                                )}
                                            </Grid>
                                            <TopRight size={{ xs: 12, sm: 5 }}>
                                                <Help />

                                                {selectedProject && (
                                                    <IconButton
                                                        aria-label={t(
                                                            'layout.qrCode'
                                                        )}
                                                        aria-haspopup="dialog"
                                                        onClick={() =>
                                                            setQRCodeDialogOpen(
                                                                true
                                                            )
                                                        }
                                                    >
                                                        <QrCodeIcon />
                                                    </IconButton>
                                                )}

                                                {selectedProject && (
                                                    <Button
                                                        sx={{
                                                            marginLeft: '10px',
                                                            background:
                                                                COLORS.ADMIN_BACKGROUND,
                                                            '&:hover': {
                                                                background:
                                                                    COLORS.ADMIN_BACKGROUND,
                                                                filter: 'brightness(150%)',
                                                            },
                                                        }}
                                                        target="_blank"
                                                        title={t(
                                                            'layout.seeEvent'
                                                        )}
                                                        href={`/${selectedProjectId}`}
                                                    >
                                                        <EyeIcon
                                                            sx={{
                                                                marginRight:
                                                                    '10px',
                                                            }}
                                                        />
                                                        {t('layout.seeEvent')}
                                                    </Button>
                                                )}
                                            </TopRight>
                                        </Grid>
                                    </TopHeader>
                                    <Grid size={12}>
                                        <Typography
                                            variant="h5"
                                            component="h1"
                                            sx={{
                                                marginTop: '20px',
                                                marginBottom: '20px',
                                            }}
                                        >
                                            {getTitle(pathname)}
                                        </Typography>
                                    </Grid>
                                </Grid>
                            </Toolbar>
                        </StyledAppBar>
                    </Translate>
                    <Menu
                        anchorEl={anchorEventSelect}
                        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
                        id={menuId}
                        keepMounted
                        transformOrigin={{
                            vertical: 'top',
                            horizontal: 'left',
                        }}
                        open={!!anchorEventSelect}
                        onClose={() => handleMenuClose()}
                        slotProps={{
                            transition: {
                                onEnter: () => {
                                    if (projects.length === 1) {
                                        dispatch(getProjects())
                                        dispatch(getOrganizations())
                                    }
                                },
                            },
                        }}
                    >
                        {projects.map((project) => (
                            <MenuItem
                                key={project.id}
                                onClick={() =>
                                    onProjectSelectedChange(project.id)
                                }
                            >
                                {project.name}{' '}
                                {project.organizationId &&
                                    `(${project.organizationName})`}
                            </MenuItem>
                        ))}
                    </Menu>
                </ThemeProvider>
            </StyledEngineProvider>
            {selectedProject && (
                <QRCodeDialog
                    open={qrCodeDialogOpen}
                    onClose={() => setQRCodeDialogOpen(false)}
                    style={plainThemeVariables(theme)}
                    title={selectedProject.name}
                    value={`${window.location.origin}/${selectedProjectId}`}
                    fileName={
                        selectedProject.name.trim() + '-qr-code-openfeedback'
                    }
                    logo={selectedProject.logoSmall}
                    eventColor={
                        selectedProject.chipColors
                            ? selectedProject.chipColors[0]
                            : undefined
                    }
                />
            )}
        </>
    )
}
