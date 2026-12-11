import { type ReactNode, useState } from 'react'
import type { User } from 'firebase/auth'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { SignInCard } from './SignInCard.tsx'
import { isEmailAddress } from './emailAddress.ts'
import { useSignInAction } from './useSignInAction.ts'
import {
    createEmailAccount,
    sendPasswordReset,
    signInWithEmail,
} from './signInActions.ts'

type Step = 'email' | 'signIn' | 'create' | 'reset' | 'resetSent'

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
    const { busy, error, setError, run } = useSignInAction({ password: true })

    const goTo = (next: Step) => {
        setError(null)
        if (next === 'create') {
            setPassword('')
        }
        setStep(next)
    }

    const checkEmail = (): boolean => {
        if (isEmailAddress(email.trim())) {
            return true
        }
        setError(t('auth.signIn.invalidEmail'))
        return false
    }
    const checkPassword = (): boolean => {
        if (password) {
            return true
        }
        setError(t('auth.signIn.errors.missingPassword'))
        return false
    }

    const emailField = (autoFocus: boolean) => (
        <TextField
            label={t('auth.signIn.email')}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoFocus={autoFocus}
            fullWidth
        />
    )
    const passwordField = (label: string, autoComplete: string) => (
        <TextField
            label={label}
            type="password"
            autoComplete={autoComplete}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            fullWidth
        />
    )
    const errorText = error && (
        <Typography color="error" role="alert" sx={{ fontSize: 14 }}>
            {error}
        </Typography>
    )
    const stepLink = (label: string, next: Step) => (
        <Link
            component="button"
            type="button"
            disabled={busy}
            onClick={() => goTo(next)}
        >
            {label}
        </Link>
    )
    // Keyed by step: each step mounts its own fields (autoFocus, no reused
    // input carrying a value over)
    const card = (
        title: string,
        primary: string,
        back: () => void,
        onSubmit: () => void,
        children: ReactNode
    ) => (
        <SignInCard
            key={step}
            title={title}
            onSubmit={onSubmit}
            actions={
                <>
                    <Button onClick={back} disabled={busy}>
                        {t('auth.signIn.cancel')}
                    </Button>
                    <Button type="submit" variant="contained" disabled={busy}>
                        {primary}
                    </Button>
                </>
            }
        >
            {children}
        </SignInCard>
    )

    switch (step) {
        case 'email':
            return card(
                t('auth.signIn.withEmail'),
                t('auth.signIn.next'),
                onCancel,
                () => checkEmail() && goTo('signIn'),
                <>
                    {emailField(true)}
                    {errorText}
                </>
            )
        case 'signIn':
            return card(
                t('auth.signIn.signIn'),
                t('auth.signIn.signIn'),
                () => goTo('email'),
                () =>
                    checkPassword() &&
                    run(async () =>
                        onSignIn(await signInWithEmail(email.trim(), password))
                    ),
                <>
                    {emailField(false)}
                    {passwordField(
                        t('auth.signIn.password'),
                        'current-password'
                    )}
                    {errorText}
                    <Typography sx={{ fontSize: 14 }}>
                        {stepLink(t('auth.signIn.troubleSigningIn'), 'reset')}
                    </Typography>
                    <Typography sx={{ fontSize: 14 }}>
                        {t('auth.signIn.noAccount')}{' '}
                        {stepLink(t('auth.signIn.createAccount'), 'create')}
                    </Typography>
                </>
            )
        case 'create':
            return card(
                t('auth.signIn.createAccount'),
                t('auth.signIn.save'),
                () => goTo('signIn'),
                () => {
                    if (!displayName.trim()) {
                        setError(t('auth.signIn.missingName'))
                        return
                    }
                    if (checkEmail() && checkPassword()) {
                        run(async () =>
                            onSignIn(
                                await createEmailAccount(
                                    email.trim(),
                                    password,
                                    displayName.trim()
                                )
                            )
                        )
                    }
                },
                <>
                    {emailField(false)}
                    <TextField
                        label={t('auth.signIn.name')}
                        autoComplete="name"
                        required
                        value={displayName}
                        onChange={(event) => setDisplayName(event.target.value)}
                        autoFocus
                        fullWidth
                    />
                    {passwordField(
                        t('auth.signIn.choosePassword'),
                        'new-password'
                    )}
                    {errorText}
                </>
            )
        case 'reset':
            return card(
                t('auth.signIn.recoverPassword'),
                t('auth.signIn.send'),
                () => goTo('signIn'),
                () =>
                    checkEmail() &&
                    run(async () => {
                        await sendPasswordReset(email.trim())
                        goTo('resetSent')
                    }),
                <>
                    <Typography sx={{ fontSize: 14 }}>
                        {t('auth.signIn.recoverPasswordHelp')}
                    </Typography>
                    {emailField(true)}
                    {errorText}
                </>
            )
        case 'resetSent':
            return (
                <SignInCard
                    key={step}
                    title={t('auth.signIn.checkEmail')}
                    onSubmit={() => goTo('signIn')}
                    actions={
                        <Button type="submit" variant="contained">
                            {t('auth.signIn.done')}
                        </Button>
                    }
                >
                    <Typography sx={{ fontSize: 14 }}>
                        {t('auth.signIn.resetSent', { email: email.trim() })}
                    </Typography>
                </SignInCard>
            )
    }
}
