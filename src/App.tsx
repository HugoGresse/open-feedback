import { Route, Router, Switch } from 'wouter'
import './App.css'

import { Page404 } from './Page404.tsx'
import { FeedbackApp } from './feedback/FeedbackApp.tsx'
import { SuspendedAdminApp } from './admin/SuspendedAdminApp.tsx'
import { SuspendedRootApp } from './root/SuspendedRootApp.tsx'
import { SuspendedSuperAdminApp } from './superAdmin/SuspendedSuperAdminApp.tsx'
import {
    replaceWhenSameLocation,
    useDecodedBrowserLocation,
} from './utils/router'

// Route paths are absolute everywhere (no nested routers), so links and
// navigate() calls keep their full paths. A <Switch> renders the first match.
export const App = () => {
    return (
        <Router
            hook={useDecodedBrowserLocation}
            aroundNav={replaceWhenSameLocation}
        >
            <Switch>
                <Route path="/">
                    <SuspendedRootApp />
                </Route>
                <Route path="/admin/*?">
                    <SuspendedAdminApp />
                </Route>
                <Route path="/superadmin/">
                    <SuspendedSuperAdminApp />
                </Route>
                <Route path="/:projectId/*?">
                    <FeedbackApp />
                </Route>
                <Route>
                    <Page404 />
                </Route>
            </Switch>
        </Router>
    )
}
