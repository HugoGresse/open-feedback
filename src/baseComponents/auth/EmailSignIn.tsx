import { useState } from 'react'
import type { User } from 'firebase/auth'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { SignInCard } from './SignInCard.tsx'
import { signInErrorKey } from './authErrorMessage.ts'
import {
    createEmailAccount,
    sendPasswordReset,
    signInWithEmail,
} from './signInActions.ts'

type Step = 'email' | 'signIn' | 'create' | 'reset' | 'resetSent'

// Same check as firebaseui: something@something.something
const looksLikeEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

export const EmailSignIn = ({
    onSignIn,
    onCancel,
}: {
    onSignIn: (user: User) => void
    onCancel: () => void
}) => {
    const { t } = useTranslation()
    const [step, setStep] = useState<Step>('email')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [displayName, setDisplayName] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)

    const goTo = (next: Step) => {
        setError(null)
        setStep(next)
    }

    const run = async (action: () => Promise<void>, onDone?: () => void) => {
        setBusy(true)
        setError(null)
        try {
            await action()
            onDone?.()
        } catch (caught) {
            const key = signInErrorKey(caught)
            setError(key && t(`auth.signIn.errors.${key}`))
        } finally {
            setBusy(false)
        }
    }

    const emailError = (): string | null =>
        looksLikeEmail(email.trim()) ? null : t('auth.signIn.invalidEmail')

    const emailField = (
        <TextField
            label={t('auth.signIn.email')}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoFocus={step === 'email' || step === 'reset'}
            fullWidth
        />
    )
    const errorText = error && (
        <Typography color="error" fontSize={14} role="alert">
            {error}
        </Typography>
    )
    const actions = (primary: string, back: () => void) => (
        <>
            <Button onClick={back} disabled={busy}>
                {t('auth.signIn.cancel')}
            </Button>
            <Button type="submit" variant="contained" disabled={busy}>
                {primary}
            </Button>
        </>
    )

    if (step === 'email') {
        return (
            <SignInCard
                title={t('auth.signIn.withEmail')}
                onSubmit={() => {
                    const invalid = emailError()
                    if (invalid) {
                        setError(invalid)
                    } else {
                        goTo('signIn')
                    }
                }}
                actions={actions(t('auth.signIn.next'), onCancel)}
            >
                {emailField}
                {errorText}
            </SignInCard>
        )
    }

    if (step === 'signIn') {
        return (
            <SignInCard
                title={t('auth.signIn.signIn')}
                onSubmit={() =>
                    run(async () =>
                        onSignIn(await signInWithEmail(email.trim(), password))
                    )
                }
                actions={actions(t('auth.signIn.signIn'), () => goTo('email'))}
            >
                {emailField}
                <TextField
                    label={t('auth.signIn.password')}
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoFocus
                    fullWidth
                />
                {errorText}
                <Typography fontSize={14}>
                    <Link
                        component="button"
                        type="button"
                        onClick={() => goTo('reset')}
                    >
                        {t('auth.signIn.troubleSigningIn')}
                    </Link>
                </Typography>
                <Typography fontSize={14}>
                    {t('auth.signIn.noAccount')}{' '}
                    <Link
                        component="button"
                        type="button"
                        onClick={() => goTo('create')}
                    >
                        {t('auth.signIn.createAccount')}
                    </Link>
                </Typography>
            </SignInCard>
        )
    }

    if (step === 'create') {
        return (
            <SignInCard
                title={t('auth.signIn.createAccount')}
                onSubmit={() => {
                    if (!displayName.trim()) {
                        setError(t('auth.signIn.missingName'))
                        return
                    }
                    run(async () =>
                        onSignIn(
                            await createEmailAccount(
                                email.trim(),
                                password,
                                displayName.trim()
                            )
                        )
                    )
                }}
                actions={actions(t('auth.signIn.save'), () => goTo('signIn'))}
            >
                {emailField}
                <TextField
                    label={t('auth.signIn.name')}
                    autoComplete="name"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    autoFocus
                    fullWidth
                />
                <TextField
                    label={t('auth.signIn.choosePassword')}
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    fullWidth
                />
                {errorText}
            </SignInCard>
        )
    }

    if (step === 'reset') {
        return (
            <SignInCard
                title={t('auth.signIn.recoverPassword')}
                onSubmit={() => {
                    const invalid = emailError()
                    if (invalid) {
                        setError(invalid)
                        return
                    }
                    run(
                        () => sendPasswordReset(email.trim()),
                        () => goTo('resetSent')
                    )
                }}
                actions={actions(t('auth.signIn.send'), () => goTo('signIn'))}
            >
                <Typography fontSize={14}>
                    {t('auth.signIn.recoverPasswordHelp')}
                </Typography>
                {emailField}
                {errorText}
            </SignInCard>
        )
    }

    return (
        <SignInCard
            title={t('auth.signIn.checkEmail')}
            onSubmit={() => goTo('signIn')}
            actions={
                <Button type="submit" variant="contained">
                    {t('auth.signIn.done')}
                </Button>
            }
        >
            <Typography fontSize={14}>
                {t('auth.signIn.resetSent', { email: email.trim() })}
            </Typography>
        </SignInCard>
    )
}
