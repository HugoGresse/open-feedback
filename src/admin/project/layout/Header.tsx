import { useState, type MouseEvent } from 'react'
import { COLORS } from '../../../constants/colors'
import { useAppDispatch, useAppSelector } from '../../../store'
import { createTheme, Grid } from '@mui/material'
import {
    ThemeProvider,
    StyledEngineProvider,
    styled,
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
import { useNavigate, useLocation, type Location } from 'react-router-dom'
import Hidden from '@mui/material/Hidden'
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
})

export interface HeaderProps {
    /** The scrolling element, the window when not set yet. */
    refTarget?: HTMLElement
    toggleDrawer: DrawerToggleHandler
}

export const Header = ({ refTarget, toggleDrawer }: HeaderProps) => {
    const location = useLocation()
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
        // DOM boundary: the clicked element inside the button
        setAnchorEventSelect(event.target as Element)
    }

    const handleMenuClose = () => {
        setAnchorEventSelect(null)
    }

    const getTitle = (location: Location) => {
        return (Object.keys(RoutingMap) as (keyof typeof RoutingMap)[])
            .filter((key) => {
                return location.pathname.includes(RoutingMap[key].url)
            })
            .map((key) => t(RoutingMap[key].i18key))
    }

    const menuId = 'primary-project-selection-menu'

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
                                <Grid container>
                                    <TopHeader item xs={12}>
                                        <Grid
                                            container
                                            justifyContent="space-between"
                                        >
                                            <Grid item xs={12} sm={7}>
                                                <Hidden mdUp>
                                                    <IconButton
                                                        onClick={(event) =>
                                                            toggleDrawer(event)
                                                        }
                                                        size="large"
                                                    >
                                                        <MenuIcon />
                                                    </IconButton>
                                                </Hidden>

                                                {selectedProject && (
                                                    <ChangeEventButton
                                                        aria-label="change event"
                                                        aria-controls={menuId}
                                                        aria-haspopup="true"
                                                        onClick={(event) =>
                                                            handleChangeEventMenuOpen(
                                                                event
                                                            )
                                                        }
                                                    >
                                                        {selectedProject.name}
                                                        {selectedOrganization &&
                                                            ` (${selectedOrganization.name})`}
                                                        <ArrowDownIcon
                                                            sx={{
                                                                marginLeft:
                                                                    '10px',
                                                            }}
                                                        />
                                                    </ChangeEventButton>
                                                )}
                                            </Grid>
                                            <TopRight item xs={12} sm={5}>
                                                <Help />

                                                {selectedProject && (
                                                    <IconButton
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
                                    <Grid item xs={12}>
                                        <Typography
                                            variant="h5"
                                            component="h2"
                                            sx={{
                                                marginTop: '20px',
                                                marginBottom: '20px',
                                            }}
                                        >
                                            {getTitle(location)}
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
                        TransitionProps={{
                            onEnter: () => {
                                if (projects.length === 1) {
                                    dispatch(getProjects())
                                    dispatch(getOrganizations())
                                }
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
