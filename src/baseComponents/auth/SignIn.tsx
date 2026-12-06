import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { User } from 'firebase/auth'
import { ProviderButton, type SignInMethod } from './ProviderButton.tsx'
import { EmailSignIn } from './EmailSignIn.tsx'
import { PhoneSignIn } from './PhoneSignIn.tsx'
import { signInErrorKey } from './authErrorMessage.ts'
import { signInWithGithub, signInWithGoogle } from './signInActions.ts'

const methods: SignInMethod[] = ['google', 'github', 'email', 'phone']

const labelKeys: Record<SignInMethod, string> = {
    google: 'auth.signIn.withGoogle',
    github: 'auth.signIn.withGithub',
    email: 'auth.signIn.withEmail',
    phone: 'auth.signIn.withPhone',
}

/**
 * Sign-in with Google, GitHub, email and password or phone, built on the
 * modular `firebase/auth` (it replaces firebaseui). An anonymous user is
 * upgraded: the account it signs in with is linked to it, or, when that
 * account exists already, the anonymous user is dropped for it.
 *
 * `onSignIn` gets the signed-in user: linking an anonymous user keeps its uid,
 * so onAuthStateChanged does not fire for it.
 */
export const SignIn = ({ onSignIn }: { onSignIn: (user: User) => void }) => {
    const { t } = useTranslation()
    const [form, setForm] = useState<'email' | 'phone' | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)

    if (form === 'email') {
        return (
            <EmailSignIn onSignIn={onSignIn} onCancel={() => setForm(null)} />
        )
    }
    if (form === 'phone') {
        return (
            <PhoneSignIn onSignIn={onSignIn} onCancel={() => setForm(null)} />
        )
    }

    const withPopup = async (signIn: () => Promise<User>) => {
        setBusy(true)
        setError(null)
        try {
            onSignIn(await signIn())
        } catch (caught) {
            const key = signInErrorKey(caught)
            setError(key && t(`auth.signIn.errors.${key}`))
        } finally {
            setBusy(false)
        }
    }

    const onClick: Record<SignInMethod, () => void> = {
        google: () => withPopup(signInWithGoogle),
        github: () => withPopup(signInWithGithub),
        email: () => setForm('email'),
        phone: () => setForm('phone'),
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
