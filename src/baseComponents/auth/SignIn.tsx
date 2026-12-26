import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { User } from 'firebase/auth'
import { authProvider } from '../../firebase.ts'
import { visuallyHidden } from '../visuallyHidden.ts'
import { LoaderMatchParent } from '../customComponent/LoaderMatchParent.tsx'
import { ProviderButton, type SignInMethod } from './ProviderButton.tsx'
import { EmailSignIn } from './EmailSignIn.tsx'
import { PhoneSignIn } from './PhoneSignIn.tsx'
import { useSignInAction } from './useSignInAction.ts'
import {
    awaitingRedirect,
    completeRedirectSignIn,
    currentPermanentUser,
    signInWithGithub,
    signInWithGoogle,
} from './signInActions.ts'
import {
    AccountLinkRequired,
    linkPendingCredential,
    type PendingLink,
    takePendingLink,
} from './accountLinking.ts'
import { readStoredPendingLink, whileLinkingAccount } from './linkingGate.ts'
import { LinkAccount, type UnlinkedSignIn } from './LinkAccount.tsx'
import { readLastSignInMethod } from './lastSignInMethod.ts'

const methods: SignInMethod[] = ['google', 'github', 'email', 'phone']

const labelKeys: Record<SignInMethod, string> = {
    google: 'auth.signIn.withGoogle',
    github: 'auth.signIn.withGithub',
    email: 'auth.signIn.withEmail',
    phone: 'auth.signIn.withPhone',
}

/**
 * Sign-in with Google, GitHub, email and password or phone, on modular
 * `firebase/auth`. An anonymous user is upgraded (see upgradeAnonymousUser).
 * A popup sign-in whose email has an account with another method links to
 * it once the user signed in to it (see LinkAccount).
 *
 * `onSignIn` gets the signed-in user: linking an anonymous user keeps its uid,
 * so onAuthStateChanged does not report it. The method this browser last
 * signed in with is pointed out (see watchSignInMethod).
 */
export const SignIn = ({ onSignIn }: { onSignIn: (user: User) => void }) => {
    const { t } = useTranslation()
    const [lastMethod] = useState(readLastSignInMethod)
    const [form, setForm] = useState<'email' | 'phone' | null>(null)
    const [link, setLink] = useState<{
        pending: PendingLink
        initialResult?: UnlinkedSignIn
        initialError?: unknown
    } | null>(null)
    // Until Auth has restored the stored session, the current user (signed in
    // or anonymous, to upgrade) is unknown: no form before that
    const [ready, setReady] = useState(false)
    const { busy, error, setError, run } = useSignInAction()
    const openForm = (next: 'email' | 'phone' | null) => {
        setError(null)
        setForm(next)
    }

    useEffect(() => {
        let mounted = true
        authProvider.authStateReady().then(() => {
            if (!mounted) {
                return
            }
            setReady(true)
            if (readStoredPendingLink() === null) {
                run(() =>
                    linkOnAccountExists(async () => {
                        const user = await completeRedirectSignIn()
                        if (user) {
                            onSignIn(user)
                        }
                    })
                )
                return
            }
            // A linking step that left for a redirect (or was interrupted):
            // the login components skip users until it is settled here
            run(() =>
                whileLinkingAccount(async () => {
                    const pending = takePendingLink()
                    let error: unknown = null
                    const user = await completeRedirectSignIn().catch(
                        (caught: unknown) => {
                            error = caught
                            return null
                        }
                    )
                    // Without a redirect result, the user may already be
                    // signed in (the page reloaded during the step)
                    const signedIn = user ?? currentPermanentUser()
                    if (!pending) {
                        if (signedIn) {
                            onSignIn(signedIn)
                        }
                        if (error) {
                            throw error
                        }
                        return
                    }
                    const result =
                        signedIn &&
                        (await linkPendingCredential(signedIn, pending))
                    if (result?.status === 'linked') {
                        onSignIn(result.user)
                        return
                    }
                    if (result?.status === 'linkFailed') {
                        // biome-ignore lint/suspicious/noConsole: intentional log
                        console.warn('Could not link', result.error)
                    }
                    setLink({
                        pending,
                        initialResult: result ?? undefined,
                        initialError: error,
                    })
                })
            )
        })
        return () => {
            mounted = false
        }
        // Once per mount: a redirect result is read only once
    }, [])

    useEffect(() => {
        // Back from the provider's page to this page kept in memory
        // (back/forward cache): the sign-in that left for the redirect never
        // settles, the form would stay busy. Load it again, as a return.
        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted && awaitingRedirect()) {
                window.location.reload()
            }
        }
        window.addEventListener('pageshow', onPageShow)
        return () => window.removeEventListener('pageshow', onPageShow)
    }, [])

    // A sign-in that met an account with another method: offer linking
    async function linkOnAccountExists(action: () => Promise<void>) {
        try {
            await action()
        } catch (error) {
            if (!(error instanceof AccountLinkRequired)) {
                throw error
            }
            setLink({ pending: error.pending })
        }
    }

    if (!ready) {
        return <LoaderMatchParent style={{ color: 'white' }} height={40} />
    }
    if (link) {
        return (
            <LinkAccount
                key={link.pending.email}
                pending={link.pending}
                initialResult={link.initialResult}
                initialError={link.initialError}
                onSignIn={onSignIn}
                onCancel={() => setLink(null)}
            />
        )
    }
    if (form === 'email') {
        return (
            <EmailSignIn onSignIn={onSignIn} onCancel={() => openForm(null)} />
        )
    }
    if (form === 'phone') {
        return (
            <PhoneSignIn onSignIn={onSignIn} onCancel={() => openForm(null)} />
        )
    }

    const withPopup = (signIn: () => Promise<User | null>) =>
        run(() =>
            linkOnAccountExists(async () => {
                const user = await signIn()
                if (user) {
                    onSignIn(user)
                }
            })
        )

    const onClick: Record<SignInMethod, () => void> = {
        google: () => withPopup(signInWithGoogle),
        github: () => withPopup(signInWithGithub),
        email: () => openForm('email'),
        phone: () => openForm('phone'),
    }

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '15px',
            }}
        >
            <Typography component="h1" sx={visuallyHidden}>
                {t('auth.signIn.title')}
            </Typography>
            {methods.map((method) => (
                <ProviderButton
                    key={method}
                    method={method}
                    label={t(labelKeys[method])}
                    badge={
                        method === lastMethod
                            ? t('auth.signIn.lastUsed')
                            : undefined
                    }
                    disabled={busy}
                    onClick={onClick[method]}
                />
            ))}
            {error && (
                <Typography
                    role="alert"
                    color="error"
                    sx={{
                        fontSize: 14,
                        maxWidth: 220,
                        bgcolor: '#fff',
                        p: 1,
                        borderRadius: 1,
                    }}
                >
                    {error}
                </Typography>
            )}
        </Box>
    )
}
