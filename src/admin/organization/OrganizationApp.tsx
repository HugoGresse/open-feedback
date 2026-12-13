import { useEffect } from 'react'
import { Organization } from './Organization.tsx'
import { OrganizationLayout } from './layout/OrganizationLayout.tsx'
import { createTheme, ThemeProvider, StyledEngineProvider } from '@mui/material'
import type { Theme } from '@mui/material/styles'
import { getOrganizations } from './core/actions/getOrganizations'
import { Redirect, Route, Switch } from 'wouter'
import { OrganizationUsers } from './users/OrganizationUsers.tsx'
import { OrganizationTheme } from './theme/OrganizationTheme.tsx'
import { OrganizationVotingForm } from './votingForm/OrganizationVotingForm.tsx'
import { OrganizationIntegration } from './integration/OrganizationIntegration.tsx'
import { useAppDispatch } from '../../store'
import {
    ORGANIZATION_ROUTES,
    ROUTE_ADMIN,
    ROUTE_ORGANIZATION_SEGMENT,
} from '../RoutingMap'

const createOrganizationTheme = (parentTheme: Theme) =>
    createTheme({
        ...parentTheme,
        palette: {
            primary: {
                ...parentTheme.palette.secondary,
            },
        },
    })

export interface OrganizationAppProps {
    organizationId: string
    onClose: () => void
}

// Absolute route paths: /admin/org/{organizationId}/users...
const ORGANIZATION_ROUTE = `${ROUTE_ADMIN}${ROUTE_ORGANIZATION_SEGMENT}/:organizationId`

export const OrganizationApp = ({
    organizationId,
    onClose,
}: OrganizationAppProps) => {
    const dispatch = useAppDispatch()

    useEffect(() => {
        dispatch(getOrganizations())
    }, [dispatch])

    const baseUrl = `${ROUTE_ADMIN}${ROUTE_ORGANIZATION_SEGMENT}/${organizationId}`

    return (
        <StyledEngineProvider injectFirst>
            <ThemeProvider theme={createOrganizationTheme}>
                <Organization
                    organizationId={organizationId}
                    key={organizationId}
                >
                    <OrganizationLayout onClose={onClose} baseUrl={baseUrl}>
                        <Switch>
                            <Route
                                path={`${ORGANIZATION_ROUTE}${ORGANIZATION_ROUTES.users.url}`}
                            >
                                <OrganizationUsers />
                            </Route>
                            <Route
                                path={`${ORGANIZATION_ROUTE}${ORGANIZATION_ROUTES.theme.url}`}
                            >
                                <OrganizationTheme />
                            </Route>
                            <Route
                                path={`${ORGANIZATION_ROUTE}${ORGANIZATION_ROUTES.votingForm.url}`}
                            >
                                <OrganizationVotingForm />
                            </Route>
                            <Route
                                path={`${ORGANIZATION_ROUTE}${ORGANIZATION_ROUTES.integration.url}`}
                            >
                                <OrganizationIntegration />
                            </Route>
                            <Route path={ORGANIZATION_ROUTE}>
                                <Redirect
                                    to={`${baseUrl}${ORGANIZATION_ROUTES.users.url}`}
                                />
                            </Route>
                        </Switch>
                    </OrganizationLayout>
                </Organization>
            </ThemeProvider>
        </StyledEngineProvider>
    )
}
