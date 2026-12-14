import { ROUTE_EVENT_BASE, RoutingMap } from '../RoutingMap'
import { Dashboard } from './dashboard/Dashboard.tsx'
import { Talks } from './talks/Talks.tsx'
import { Speakers } from './speakers/Speakers.tsx'
import { VotingForm } from './settings/votingForm/VotingForm.tsx'
import { Setup } from './settings/setup/Setup.tsx'
import { Project } from './Project.tsx'
import { useEffect } from 'react'
import { Redirect, Route, Switch, useParams } from 'wouter'
import { ProjectSettings } from './settings/event/ProjectSettings.tsx'
import { ProjectLayout } from './layout/ProjectLayout.tsx'
import { useAppDispatch } from '../../store'
import { Layout404 } from '../baseComponents/Layout404.tsx'
import { Moderation } from './moderation/Moderation.tsx'
import { ProjectUsers } from './settings/users/ProjectUsers.tsx'
import { Integration } from './settings/integration/Integration.tsx'
import { getProject } from './core/actions/getProject'

// Absolute route paths: /admin/event/{projectId}/dashboard/...
const PROJECT_ROUTE = `${ROUTE_EVENT_BASE}/:projectId`

export const ProjectApp = () => {
    const params = useParams<{ projectId?: string }>()
    const dispatch = useAppDispatch()

    useEffect(() => {
        dispatch(getProject(null, true))
    }, [dispatch])

    if (!params.projectId) {
        // Not reachable: the route of this component is /admin/event/:projectId/*
        return <Layout404 />
    }

    return (
        <Project urlProjectId={params.projectId} key={params.projectId}>
            <ProjectLayout baseUrl={ROUTE_EVENT_BASE}>
                <Switch>
                    <Route path={PROJECT_ROUTE}>
                        <Redirect
                            to={`${ROUTE_EVENT_BASE}/${params.projectId}${RoutingMap.dashboard.url}`}
                            replace
                        />
                    </Route>

                    <Route path={`${PROJECT_ROUTE}${RoutingMap.dashboard.url}`}>
                        <Dashboard />
                    </Route>
                    <Route path={`${PROJECT_ROUTE}${RoutingMap.talks.url}`}>
                        <Talks />
                    </Route>
                    <Route path={`${PROJECT_ROUTE}${RoutingMap.speakers.url}`}>
                        <Speakers />
                    </Route>
                    <Route
                        path={`${PROJECT_ROUTE}${RoutingMap.moderation.url}`}
                    >
                        <Moderation />
                    </Route>

                    <Route
                        path={`${PROJECT_ROUTE}${RoutingMap.settingEvent.url}`}
                    >
                        <ProjectSettings />
                    </Route>

                    <Route
                        path={`${PROJECT_ROUTE}${RoutingMap.settingVotingform.url}`}
                    >
                        <VotingForm />
                    </Route>

                    <Route
                        path={`${PROJECT_ROUTE}${RoutingMap.settingSetup.url}`}
                    >
                        <Setup />
                    </Route>

                    <Route
                        path={`${PROJECT_ROUTE}${RoutingMap.settingUsers.url}`}
                    >
                        <ProjectUsers />
                    </Route>

                    <Route
                        path={`${PROJECT_ROUTE}${RoutingMap.settingIntegration.url}`}
                    >
                        <Integration />
                    </Route>
                </Switch>
            </ProjectLayout>
        </Project>
    )
}
