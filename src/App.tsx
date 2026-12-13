import { Route, BrowserRouter as Router, Routes } from 'react-router'
import './App.css'

import { Page404 } from './Page404.tsx'
import { FeedbackApp } from './feedback/FeedbackApp.tsx'
import { SuspendedAdminApp } from './admin/SuspendedAdminApp.tsx'
import { SuspendedRootApp } from './root/SuspendedRootApp.tsx'
import { SuspendedSuperAdminApp } from './superAdmin/SuspendedSuperAdminApp.tsx'

export const App = () => {
    return (
        // react-router 7+ wraps navigations in startTransition by default. The app
        // sets local state next to navigate() (organization panel, invite
        // dialog), which then renders once more with the old location; keep
        // the v6 behaviour: location updates in the same render.
        <Router useTransitions={false}>
            <Routes>
                <Route path="/" element={<SuspendedRootApp />} />
                <Route path="/admin/" element={<SuspendedAdminApp />} />
                <Route path="/admin//*" element={<SuspendedAdminApp />} />
                <Route
                    path="/superadmin/"
                    element={<SuspendedSuperAdminApp />}
                />
                <Route path="/:projectId//*" element={<FeedbackApp />} />
                <Route path="*" element={<Page404 />} />
            </Routes>
        </Router>
    )
}
