import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useMatch } from 'react-router-dom'
import { AppLayout } from './AppLayout.tsx'
import { TalksListWrapper } from './talks/TalksListWrapper.tsx'
import { I18nextProvider } from 'react-i18next'
import { i18n } from './translations/i18n'
import { useMediaQuery } from '@mui/material'
import { ThemeProvider, StyledEngineProvider } from '@mui/material/styles'
import { ErrorBoundary } from '../baseComponents/customComponent/ErrorBoundary.tsx'
import { ALERT_REACT_CATCHED_ERROR_FEEDBACK } from '../utils/alerting/alerts'
import { useQuery } from '../utils/useQuery'
import { feedbackThemes } from './feedbackTheme'
import { LoaderMatchParent } from '../baseComponents/customComponent/LoaderMatchParent.tsx'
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
    const forceColorScheme = useQuery().get('forceColorScheme')
    let prefersDarkMode = useMediaQuery('(prefers-color-scheme: dark)')
    if (forceColorScheme) {
        if (forceColorScheme === 'light') {
            prefersDarkMode = false
        } else if (forceColorScheme === 'dark') {
            prefersDarkMode = true
        }
    }

    const theme = feedbackThemes[prefersDarkMode ? 'dark' : 'light']

    // Fetch the talk page before it renders: right away for a talk opened
    // directly (AppLayout renders it only once the project is loaded), else
    // with the talks, as most voters open one next and a project with a
    // single talk redirects to it.
    const isTalkPage = useMatch('/:projectId/:date/:talkId') !== null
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
                <StyledEngineProvider injectFirst>
                    <ThemeProvider theme={theme}>
                        <Routes>
                            <Route
                                path="/"
                                element={
                                    <AppLayout>
                                        <TalksListWrapper />
                                    </AppLayout>
                                }
                            />
                            <Route
                                path="/:date"
                                element={
                                    <AppLayout>
                                        <TalksListWrapper />
                                    </AppLayout>
                                }
                            />
                            <Route
                                path="/:date/:talkId"
                                element={
                                    <AppLayout>
                                        <Suspense
                                            fallback={<LoaderMatchParent />}
                                        >
                                            <Talk />
                                        </Suspense>
                                    </AppLayout>
                                }
                            />
                        </Routes>
                    </ThemeProvider>
                </StyledEngineProvider>
            </I18nextProvider>
        </ErrorBoundary>
    )
}
