import { lazy, Suspense, useEffect } from 'react'
import { Route, Switch, useRoute } from 'wouter'
import { AppLayout } from './AppLayout.tsx'
import { TalksListWrapper } from './talks/TalksListWrapper.tsx'
import { I18nextProvider } from 'react-i18next'
import { i18n } from './translations/i18n'
import { ErrorBoundary } from '../baseComponents/customComponent/ErrorBoundary.tsx'
import { ALERT_REACT_CATCHED_ERROR_FEEDBACK } from '../utils/alerting/alerts'
import { FeedbackTheme } from './FeedbackTheme.tsx'
import { useColorScheme } from './useColorScheme'
import { Loader } from '../baseComponents/ui/Loader.tsx'
import { loadOnce } from '../utils/loadOnce'
import { useAppSelector } from '../store'
import { getProjectSelector } from './project/projectSelectors'

// The talk page (the vote form) is a chunk of its own: the talk list renders
// without it. React.lazy keeps a failure for good, so the import is tried
// twice before the error boundary shows.
const loadTalk = loadOnce(() => import('./talk/Talk.tsx'))
const Talk = lazy(() =>
    loadTalk()
        .catch(() => loadTalk())
        .then((module) => ({ default: module.Talk }))
)

export const FeedbackApp = () => {
    const colorScheme = useColorScheme()

    // Fetch the talk page before it renders: right away for a talk opened
    // directly (AppLayout renders it only once the project is loaded), else
    // with the talks, as most voters open one next and a project with a
    // single talk redirects to it.
    const [isTalkPage] = useRoute('/:projectId/:date/:talkId')
    const isProjectLoaded = useAppSelector(getProjectSelector) !== null
    useEffect(() => {
        if (isTalkPage || isProjectLoaded) {
            // A failed prefetch is tried again when the page renders
            loadTalk().catch(() => {})
        }
    }, [isTalkPage, isProjectLoaded])

    return (
        <ErrorBoundary errorToReport={ALERT_REACT_CATCHED_ERROR_FEEDBACK}>
            <I18nextProvider i18n={i18n}>
                <FeedbackTheme colorScheme={colorScheme}>
                    <Switch>
                        <Route path="/:projectId/">
                            <AppLayout>
                                <TalksListWrapper />
                            </AppLayout>
                        </Route>
                        <Route path="/:projectId/:date">
                            <AppLayout>
                                <TalksListWrapper />
                            </AppLayout>
                        </Route>
                        <Route path="/:projectId/:date/:talkId">
                            <AppLayout>
                                <Suspense fallback={<Loader />}>
                                    <Talk />
                                </Suspense>
                            </AppLayout>
                        </Route>
                    </Switch>
                </FeedbackTheme>
            </I18nextProvider>
        </ErrorBoundary>
    )
}
