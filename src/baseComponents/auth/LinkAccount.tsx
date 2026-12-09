import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { User } from 'firebase/auth'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { SignInCard } from './SignInCard.tsx'
import { ProviderButton } from './ProviderButton.tsx'
import { useSignInAction } from './useSignInAction.ts'
import {
    type LinkMethod,
    type LinkResult,
    linkMethods,
    type PendingLink,
} from './accountLinking.ts'
import { oauthProviders } from './oauthProviders.ts'
import {
    existingAccountMethods,
    sendPasswordReset,
    signInToLinkAccount,
} from './signInActions.ts'

const labelKeys: Record<LinkMethod, string> = {
    google: 'auth.signIn.withGoogle',
    github: 'auth.signIn.withGithub',
    email: 'auth.signIn.withEmail',
}

/** Signed in, without the pending credential added: why */
export type UnlinkedSignIn = Exclude<LinkResult, { status: 'linked' }>

const accountName = (user: User) =>
    user.email ?? user.phoneNumber ?? user.displayName ?? user.uid

/**
 * The popup sign-in met an existing account with the same email: the user
 * signs in to it with the method it uses, then the popup's credential is
 * added to it (see signInToLinkAccount). Firebase does not always say which
 * method that is (email enumeration protection), so all are offered.
 */
export const LinkAccount = ({
    pending,
    initialResult = null,
    onSignIn,
    onCancel,
}: {
    pending: PendingLink
    /** A linking step that returned from a redirect without linking */
    initialResult?: UnlinkedSignIn | null
    onSignIn: (user: User) => void
    onCancel: () => void
}) => {
    const { t } = useTranslation()
    const [methods, setMethods] = useState(() =>
        linkMethods([], pending.providerId)
    )
    const [step, setStep] = useState<'choose' | 'password' | 'resetSent'>(
        'choose'
    )
    const [password, setPassword] = useState('')
    const [unlinked, setUnlinked] = useState<UnlinkedSignIn | null>(
        initialResult
    )
    const { busy, error, setError, run } = useSignInAction({
        password: step === 'password',
    })
    const provider = oauthProviders[pending.providerId].name
    const { email } = pending

    useEffect(() => {
        let mounted = true
        existingAccountMethods(pending).then((known) => {
            if (mounted) {
                setMethods(known)
            }
        })
        return () => {
            mounted = false
        }
    }, [pending])

    const goTo = (next: typeof step) => {
        setError(null)
        setPassword('')
        setStep(next)
    }

    const signInWith = (method: LinkMethod) =>
        run(async () => {
            const result = await signInToLinkAccount(pending, method, password)
            if (!result) {
                // The page leaves for a redirect, SignIn finishes on return
                return
            }
            if (result.status === 'linked') {
                onSignIn(result.user)
                return
            }
            if (result.status === 'linkFailed') {
                // biome-ignore lint/suspicious/noConsole: the message shown is generic
                console.warn('Could not link the account', result.error)
            }
            setUnlinked(result)
            setStep('choose')
        })

    const errorText = error && (
        <Typography color="error" fontSize={14} role="alert">
            {error}
        </Typography>
    )

    if (step === 'password') {
        return (
            <SignInCard
                key={step}
                title={t('auth.signIn.link.signInTo', { provider })}
                onSubmit={() => {
                    if (!password) {
                        setError(t('auth.signIn.errors.missingPassword'))
                        return
                    }
                    signInWith('email')
                }}
                actions={
                    <>
                        <Button onClick={() => goTo('choose')} disabled={busy}>
                            {t('auth.signIn.cancel')}
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={busy}
                        >
                            {t('auth.signIn.signIn')}
                        </Button>
                    </>
                }
            >
                <TextField
                    label={t('auth.signIn.email')}
                    type="email"
                    autoComplete="email"
                    value={email}
                    inputProps={{ readOnly: true }}
                    fullWidth
                />
                <TextField
                    label={t('auth.signIn.password')}
                    type="password"
                    autoComplete="current-password"
                    required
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
                        disabled={busy}
                        onClick={() =>
                            run(async () => {
                                await sendPasswordReset(email)
                                goTo('resetSent')
                            })
                        }
                    >
                        {t('auth.signIn.troubleSigningIn')}
                    </Link>
                </Typography>
            </SignInCard>
        )
    }

    if (step === 'resetSent') {
        return (
            <SignInCard
                key={step}
                title={t('auth.signIn.checkEmail')}
                onSubmit={() => goTo('password')}
                actions={
                    <Button type="submit" variant="contained">
                        {t('auth.signIn.done')}
                    </Button>
                }
            >
                <Typography fontSize={14}>
                    {t('auth.signIn.resetSent', { email })}
                </Typography>
            </SignInCard>
        )
    }

    // Signed in to the right account, the credential could not be added: the
    // user can only go on. Signed in to another account: try again, or go on
    // with it.
    const canRetry = unlinked?.status !== 'linkFailed'
    return (
        <SignInCard
            key={step}
            title={t('auth.signIn.link.title')}
            onSubmit={() => undefined}
            actions={
                unlinked ? (
                    <Button
                        variant="contained"
                        disabled={busy}
                        onClick={() => onSignIn(unlinked.user)}
                    >
                        {t('auth.signIn.link.continueAs', {
                            account: accountName(unlinked.user),
                        })}
                    </Button>
                ) : (
                    <Button onClick={onCancel} disabled={busy}>
                        {t('auth.signIn.cancel')}
                    </Button>
                )
            }
        >
            <Typography fontSize={14}>
                {t('auth.signIn.link.explanation', { email, provider })}
            </Typography>
            {unlinked && (
                <Typography color="error" fontSize={14} role="alert">
                    {unlinked.status === 'wrongAccount'
                        ? t('auth.signIn.link.wrongAccount', {
                              email,
                              provider,
                              account: accountName(unlinked.user),
                          })
                        : t('auth.signIn.link.linkFailed', { provider })}
                </Typography>
            )}
            {canRetry &&
                methods.map((method) => (
                    <ProviderButton
                        key={method}
                        method={method}
                        label={t(labelKeys[method])}
                        disabled={busy}
                        onClick={() =>
                            method === 'email'
                                ? goTo('password')
                                : signInWith(method)
                        }
                    />
                ))}
            {errorText}
        </SignInCard>
    )
}
