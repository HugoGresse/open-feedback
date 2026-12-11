import {
    lazy,
    memo,
    type ReactNode,
    Suspense,
    useEffect,
    useState,
} from 'react'
import { I18nextProvider } from 'react-i18next'
import logoWhite from '../assets/logo-openfeedback-white.png'
import { onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth'
import { authProvider } from '../firebase'
import { i18n } from '../admin/translations/i18n'
import { LoaderMatchParent } from '../baseComponents/customComponent/LoaderMatchParent.tsx'
import Box from '@mui/material/Box'
import { Button } from '@mui/material'
import { useIsSuperAdmin } from './hooks/useIsSuperAdmin.ts'
import { isLinkingAccount } from '../baseComponents/auth/linkingGate.ts'
import { watchSignInMethod } from '../baseComponents/auth/lastSignInMethod.ts'

// The sign-in form loads only when someone has to sign in
const SignIn = lazy(() =>
    import('../baseComponents/auth/SignIn.tsx').then((module) => ({
        default: module.SignIn,
    }))
)

export const LoginSuperAdmin = memo(({ children }: { children: ReactNode }) => {
    // A linking step still running (or back from its redirect) is finished
    // by the sign-in form, which reports the user
    const [loggedInUser, setUser] = useState<{ uid: string } | null>(() =>
        isLinkingAccount() ? null : authProvider.currentUser
    )
    const isSuperAdmin = useIsSuperAdmin(loggedInUser)

    const setUserIfNeeded = (user: { uid: string } | null) => {
        if (JSON.stringify(user) !== JSON.stringify(loggedInUser)) {
            setUser(user)
        }
    }

    const signOut = () => {
        firebaseSignOut(authProvider).then(() => {
            setUser(null)
        })
    }

    // For the sign-in form to point out the last method on the next visit
    useEffect(() => watchSignInMethod(authProvider), [])

    useEffect(() => {
        const unregisterAuthObserver = onAuthStateChanged(
            authProvider,
            (user) => {
                if (user && isLinkingAccount()) {
                    // The sign-in form reports it (onSignIn) once linked
                    return
                }
                if (user) {
                    if (user.isAnonymous) {
                        setUserIfNeeded(null)
                    } else {
                        setUserIfNeeded(user)
                    }
                } else if (loggedInUser) {
                    setUserIfNeeded(null)
                }
            }
        )
        return () => {
            unregisterAuthObserver()
        }
    }, [loggedInUser])

    if (loggedInUser && !isSuperAdmin) {
        return (
            <Box sx={{ color: 'white' }}>
                <p>NOT A SUPER ADMIN, YOU CAN&apos;T SEE THIS OUST!</p>
                <Button variant="contained" onClick={() => signOut()}>
                    LOGOUT
                </Button>
            </Box>
        )
    }

    if (loggedInUser) {
        return (
            <>
                <Button variant="contained" onClick={() => signOut()}>
                    LOGOUT
                </Button>
                {children}
            </>
        )
    }

    return (
        <Box
            sx={{
                height: '100vh',
                padding: 1,
                display: 'flex',
                boxSizing: 'border-box',
            }}
        >
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    flexGrow: '1',
                    textAlign: 'center',
                }}
            >
                <img
                    height="40"
                    src={logoWhite}
                    alt="open feedback"
                    style={{ marginBottom: '40px' }}
                />
                {/* The sign-in strings live in the admin translations */}
                <I18nextProvider i18n={i18n}>
                    <Suspense
                        fallback={
                            <LoaderMatchParent
                                style={{ color: 'white' }}
                                height={40}
                            />
                        }
                    >
                        <SignIn
                            onSignIn={(user) =>
                                // Upgrading an anonymous user keeps its uid,
                                // which onAuthStateChanged does not report,
                                // and it skips an account signed in to link
                                setUserIfNeeded(user.isAnonymous ? null : user)
                            }
                        />
                    </Suspense>
                </I18nextProvider>
            </Box>
        </Box>
    )
})
