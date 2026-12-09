import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { User } from 'firebase/auth'
import { authProvider } from '../../firebase.ts'
import { LoaderMatchParent } from '../customComponent/LoaderMatchParent.tsx'
import { ProviderButton, type SignInMethod } from './ProviderButton.tsx'
import { EmailSignIn } from './EmailSignIn.tsx'
import { PhoneSignIn } from './PhoneSignIn.tsx'
import { useSignInAction } from './useSignInAction.ts'
import {
    completeRedirectSignIn,
    signInWithGithub,
    signInWithGoogle,
} from './signInActions.ts'
import {
    AccountLinkRequired,
    linkPendingCredential,
    type PendingLink,
    takePendingLink,
} from './accountLinking.ts'
import { whileLinkingAccount } from './linkingGate.ts'
import { LinkAccount, type UnlinkedSignIn } from './LinkAccount.tsx'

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
 * so onAuthStateChanged does not report it.
 */
export const SignIn = ({ onSignIn }: { onSignIn: (user: User) => void }) => {
    const { t } = useTranslation()
    const [form, setForm] = useState<'email' | 'phone' | null>(null)
    const [link, setLink] = useState<{
        pending: PendingLink
        initialResult?: UnlinkedSignIn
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
            run(() =>
                linkOnAccountExists(() =>
                    whileLinkingAccount(async () => {
                        // A linking step that left for a redirect
                        const pending = takePendingLink()
                        const user = await completeRedirectSignIn().catch(
                            (error: unknown) => {
                                if (!pending) {
                                    throw error
                                }
                                // Back to the linking step, to try again
                                // biome-ignore lint/suspicious/noConsole: intentional log
                                console.warn('Sign-in to link failed', error)
                                return null
                            }
                        )
                        if (!pending) {
                            if (user) {
                                onSignIn(user)
                            }
                            return
                        }
                        if (!user) {
                            setLink({ pending })
                            return
                        }
                        const result = await linkPendingCredential(
                            user,
                            pending
                        )
                        if (result.status === 'linked') {
                            onSignIn(result.user)
                        } else {
                            if (result.status === 'linkFailed') {
                                // biome-ignore lint/suspicious/noConsole: intentional log
                                console.warn('Could not link', result.error)
                            }
                            setLink({ pending, initialResult: result })
                        }
                    })
                )
            )
        })
        return () => {
            mounted = false
        }
        // Once per mount: a redirect result is read only once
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
            display="flex"
            flexDirection="column"
            alignItems="center"
            gap="15px"
        >
            {methods.map((method) => (
                <ProviderButton
                    key={method}
                    method={method}
                    label={t(labelKeys[method])}
                    disabled={busy}
                    onClick={onClick[method]}
                />
            ))}
            {error && (
                <Typography
                    role="alert"
                    fontSize={14}
                    maxWidth={220}
                    bgcolor="#fff"
                    color="error"
                    p={1}
                    borderRadius={1}
                >
                    {error}
                </Typography>
            )}
        </Box>
    )
}
