import { Suspense, lazy } from 'react'
import { Loader } from '../baseComponents/ui/Loader.tsx'

const SuperAdminApp = lazy(() =>
    import('./SuperAdminApp.tsx').then((module) => ({
        default: module.SuperAdminApp,
    }))
)

export const SuspendedSuperAdminApp = () => {
    return (
        <Suspense
            // Takes over the loader of index.html, at the same place
            fallback={<Loader height="90vh" appearDelayed={false} />}
        >
            <SuperAdminApp />
        </Suspense>
    )
}
