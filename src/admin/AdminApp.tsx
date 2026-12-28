import { useEffect } from 'react'
import { I18nextProvider } from 'react-i18next'
import { i18n } from './translations/i18n'
import { setFavicon } from '../utils/dom'
import { Login } from './auth/Login.tsx'
import { Redirect, Route, Switch, useParams } from 'wouter'
import { AdminRoot } from './root/AdminRoot.tsx'
import { Notifications } from './notification/Notifications.tsx'
import {
    createTheme,
    ThemeProvider,
    StyledEngineProvider,
    responsiveFontSizes,
} from '@mui/material'
import { ProjectApp } from './project/ProjectApp.tsx'
import { Helmet, HelmetProvider } from 'react-helmet-async'
import { useSmallchat } from './project/utils/smallchat'
import { COLORS } from '../constants/colors'
import { SlidingOrganizationApp } from './organization/SlidingOrganizationApp.tsx'
import { AdapterLuxon } from '@mui/x-date-pickers/AdapterLuxon'
import { LocalizationProvider } from '@mui/x-date-pickers'
import { DateTime } from 'luxon'
import { EnforceTrailingSlash } from '../utils/EnforceTrailingSlash.tsx'
import { ROUTE_EVENT_BASE, RoutingMap } from './RoutingMap'
import { InviteDialogFromUrl } from './users/InviteDialog.tsx'
import { themeComponents } from './baseComponents/themeComponents.ts'

// Custom palette keys of the admin theme.
declare module '@mui/material/styles' {
    interface PaletteColor {
        inputLabel?: string
        buttonSecondaryBackground?: string
        buttonSecondaryText?: string
    }
    interface SimplePaletteColorOptions {
        inputLabel?: string
        buttonSecondaryBackground?: string
        buttonSecondaryText?: string
    }
}

const innerTheme = responsiveFontSizes(
    createTheme({
        components: themeComponents,
        palette: {
            mode: 'light',
            primary: {
                light: COLORS.LIGHT_RED_ORANGE,
                main: COLORS.ADMIN_PRIMARY,
                dark: COLORS.ADMIN_PRIMARY_DARK,
                contrastText: '#fff',
                inputLabel: COLORS.ADMIN_PRIMARY_TEXT,
            },
            secondary: {
                light: '#6ec6ff',
                main: COLORS.ADMIN_SECONDARY,
                dark: COLORS.ADMIN_SECONDARY_DARK,
                contrastText: '#fff',
                buttonSecondaryBackground: '#fff',
                buttonSecondaryText: '#111',
            },
        },
        typography: {
            h2: {
                fontSize: 40,
            },
            h3: {
                fontSize: 28,
            },
        },
    })
)

/** `/admin/{projectId}/` is a shortcut to the project admin. */
const RedirectToProject = () => {
    const { projectId } = useParams<{ projectId: string }>()
    return (
        <Redirect
            to={`${ROUTE_EVENT_BASE}/${projectId}${RoutingMap.dashboard.url}`}
            replace
        />
    )
}

export function AdminApp() {
    useSmallchat()

    useEffect(() => {
        setFavicon('/favicon-root.ico')
    }, [])

    return (
        <I18nextProvider i18n={i18n}>
            <HelmetProvider>
                <Helmet>
                    <title>Admin - Open Feedback</title>
                </Helmet>
                <Login>
                    <StyledEngineProvider injectFirst>
                        <ThemeProvider theme={innerTheme}>
                            <LocalizationProvider
                                dateAdapter={AdapterLuxon}
                                adapterLocale={
                                    DateTime.now().resolvedLocaleOptions()
                                        .locale
                                }
                            >
                                <EnforceTrailingSlash>
                                    <Switch>
                                        <Route path="/admin/event/">
                                            <Redirect to="/admin/" />
                                        </Route>
                                        <Route path="/admin/event/:projectId/*?">
                                            <ProjectApp />
                                        </Route>
                                        <Route path="/admin/:projectId/">
                                            <RedirectToProject />
                                        </Route>
                                        <Route>
                                            <AdminRoot />
                                        </Route>
                                    </Switch>
                                </EnforceTrailingSlash>
                                <SlidingOrganizationApp />
                                <InviteDialogFromUrl />

                                <Notifications />
                            </LocalizationProvider>
                        </ThemeProvider>
                    </StyledEngineProvider>
                </Login>
            </HelmetProvider>
        </I18nextProvider>
    )
}
