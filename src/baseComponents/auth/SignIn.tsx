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
 *
 * `onSignIn` gets the signed-in user: linking an anonymous user keeps its uid,
 * so onAuthStateChanged does not report it.
 */
export const SignIn = ({ onSignIn }: { onSignIn: (user: User) => void }) => {
    const { t } = useTranslation()
    const [form, setForm] = useState<'email' | 'phone' | null>(null)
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
            run(async () => {
                const user = await completeRedirectSignIn()
                if (user) {
                    onSignIn(user)
                }
            })
        })
        return () => {
            mounted = false
        }
        // Once per mount: a redirect result is read only once
    }, [])

    if (!ready) {
        return <LoaderMatchParent style={{ color: 'white' }} height={40} />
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
        run(async () => {
            const user = await signIn()
            if (user) {
                onSignIn(user)
            }
        })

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
