import { Suspense, lazy } from 'react'
import { LoaderMatchParent } from '../baseComponents/customComponent/LoaderMatchParent.tsx'

const SuperAdminApp = lazy(() =>
    import('./SuperAdminApp.tsx').then((module) => ({
        default: module.SuperAdminApp,
    }))
)

export const SuspendedSuperAdminApp = () => {
    return (
        <Suspense
            // Takes over the loader of index.html, at the same place
            fallback={<LoaderMatchParent height="90vh" appearDelayed={false} />}
        >
            <SuperAdminApp />
        </Suspense>
    )
}
