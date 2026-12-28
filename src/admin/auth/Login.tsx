import {
    lazy,
    memo,
    type ReactNode,
    Suspense,
    useCallback,
    useEffect,
    useRef,
} from 'react'
import logoWhite from '../../assets/logo-openfeedback-white.png'
import {
    onAuthStateChanged,
    sendEmailVerification,
    type User,
} from 'firebase/auth'
import { authProvider, isUsingEmulators } from '../../firebase.ts'
import { useAppDispatch, useAppSelector } from '../../store'
import { getLoginErrorSelector, isLoggedSelector } from './authSelectors'
import { didSignIn, signOut } from './authActions'
import { LoaderMatchParent } from '../../baseComponents/customComponent/LoaderMatchParent.tsx'
import Box from '@mui/material/Box'
import { HEX_COLORS } from '../../constants/colors'
import { EmulatorLogin, setLoginCookie } from './EmulatorLogin.tsx'
import { shouldSendVerificationEmail } from './verificationEmail.ts'
import { isLinkingAccount } from '../../baseComponents/auth/linkingGate.ts'
import { watchSignInMethod } from '../../baseComponents/auth/lastSignInMethod.ts'

// Users sent a verification email since this page loaded: the listener fires
// again for the same user when Login mounts again, so the email goes out once
// per user and page load (another tab or a reload sends its own)
const verificationEmailSentTo = new Set<string>()

// The sign-in form loads only when someone has to sign in
const SignIn = lazy(() =>
    import('../../baseComponents/auth/SignIn.tsx').then((module) => ({
        default: module.SignIn,
    }))
)

interface LoginProps {
    children?: ReactNode
}

export const Login = memo(({ children }: LoginProps) => {
    const dispatch = useAppDispatch()
    const isLoggedIn = useAppSelector(isLoggedSelector)
    const loginError = useAppSelector(getLoginErrorSelector)
    // Whether a signed-in user was seen, read by the listener without
    // attaching it again on every change
    const hadUser = useRef(!!authProvider.currentUser)
    // Last user handled, so the sign-in form does not handle it again
    const handled = useRef<{ uid: string; displayName: string | null } | null>(
        null
    )

    const onUser = useCallback(
        (user: User) => {
            handled.current = { uid: user.uid, displayName: user.displayName }
            if (user.isAnonymous) {
                hadUser.current = false
                dispatch(signOut())
            } else {
                hadUser.current = true
                dispatch(didSignIn(user))
            }
            if (shouldSendVerificationEmail(user, verificationEmailSentTo)) {
                verificationEmailSentTo.add(user.uid)
                sendEmailVerification(user, {
                    url: `https://${import.meta.env.VITE_AUTH_DOMAIN}/admin/`,
                }).catch((error) => {
                    // Let the next auth event for this user retry
                    verificationEmailSentTo.delete(user.uid)
                    // biome-ignore lint/suspicious/noConsole: intentional log
                    console.warn('Could not send the verification email', error)
                })
            }
        },
        [dispatch]
    )

    // For the sign-in form to point out the last method on the next visit
    useEffect(() => watchSignInMethod(authProvider), [])

    useEffect(() => {
        const unregisterAuthObserver = onAuthStateChanged(
            authProvider,
            (user) => {
                if (isUsingEmulators) {
                    setLoginCookie(!!user)
                }
                if (user && isLinkingAccount()) {
                    // The account signed in to get another sign-in method
                    // linked: the form reports it (onSignIn) once linked
                    return
                }
                if (user) {
                    onUser(user)
                    return
                }
                // Signed out: the next sign-in of the same user is new, the
                // sign-in form may be the only one to report it (linking)
                handled.current = null
                if (hadUser.current) {
                    // Checking hadUser prevent signOut if the is no user to signOut currently.
                    // It may happen with the listener is first attached, no user is logged in, and this method is called.
                    // It also prevent the inviteId to be remove from the url.
                    hadUser.current = false
                    dispatch(signOut())
                }
            }
        )
        return () => {
            unregisterAuthObserver()
        }
    }, [dispatch, onUser])

    if (isLoggedIn) {
        return children
    }

    return (
        <Box
            component="main"
            sx={{
                height: '100vh',
                bgcolor: HEX_COLORS.RED_ORANGE,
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
                {isUsingEmulators && <EmulatorLogin />}
                <Box sx={{ width: '100%', mt: isUsingEmulators ? 2 : 0 }}>
                    <Suspense
                        fallback={
                            <LoaderMatchParent
                                style={{ color: 'white' }}
                                height={40}
                            />
                        }
                    >
                        <SignIn
                            onSignIn={(user) => {
                                // The listener misses an upgraded anonymous
                                // user (same uid), a name set after the
                                // account was created and an account signed
                                // in to link another method
                                if (
                                    handled.current?.uid !== user.uid ||
                                    handled.current.displayName !==
                                        user.displayName
                                ) {
                                    onUser(user)
                                }
                            }}
                        />
                    </Suspense>
                </Box>
                {loginError && (
                    <Box
                        role="alert"
                        sx={{
                            mt: 2,
                            paddingX: 2,
                            paddingY: 1,
                            borderRadius: 1,
                            bgcolor: 'background.paper',
                            color: 'error.main',
                        }}
                    >
                        {loginError}
                    </Box>
                )}
            </Box>
        </Box>
    )
})

Login.displayName = 'Login'
