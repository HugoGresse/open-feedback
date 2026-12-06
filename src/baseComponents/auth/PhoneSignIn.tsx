import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RecaptchaVerifier, type User } from 'firebase/auth'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { authProvider } from '../../firebase.ts'
import { SignInCard } from './SignInCard.tsx'
import { signInErrorKey } from './authErrorMessage.ts'
import { toE164 } from './phoneNumber.ts'
import { type PhoneCodeCheck, sendPhoneCode } from './signInActions.ts'

export const PhoneSignIn = ({
    onSignIn,
    onCancel,
}: {
    onSignIn: (user: User) => void
    onCancel: () => void
}) => {
    const { t } = useTranslation()
    const [phone, setPhone] = useState('')
    const [code, setCode] = useState('')
    const [checkCode, setCheckCode] = useState<PhoneCodeCheck | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    const recaptchaContainer = useRef<HTMLDivElement>(null)
    const verifier = useRef<RecaptchaVerifier | null>(null)

    useEffect(
        () => () => {
            verifier.current?.clear()
            verifier.current = null
        },
        []
    )

    const run = async (action: () => Promise<void>) => {
        setBusy(true)
        setError(null)
        try {
            await action()
        } catch (caught) {
            const key = signInErrorKey(caught)
            setError(key && t(`auth.signIn.errors.${key}`))
        } finally {
            setBusy(false)
        }
    }

    const errorText = error && (
        <Typography color="error" fontSize={14} role="alert">
            {error}
        </Typography>
    )

    const card = !checkCode ? (
        <SignInCard
            title={t('auth.signIn.enterPhone')}
            onSubmit={() => {
                const number = toE164(phone)
                if (!number) {
                    setError(t('auth.signIn.errors.invalidPhone'))
                    return
                }
                run(async () => {
                    // Invisible reCAPTCHA, solved when the code is sent
                    verifier.current ??= new RecaptchaVerifier(
                        authProvider,
                        recaptchaContainer.current as HTMLDivElement,
                        { size: 'invisible' }
                    )
                    const check = await sendPhoneCode(number, verifier.current)
                    // A function in state is set through an updater
                    setCheckCode(() => check)
                })
            }}
            actions={
                <>
                    <Button onClick={onCancel} disabled={busy}>
                        {t('auth.signIn.cancel')}
                    </Button>
                    <Button type="submit" variant="contained" disabled={busy}>
                        {t('auth.signIn.verify')}
                    </Button>
                </>
            }
        >
            <TextField
                label={t('auth.signIn.phone')}
                type="tel"
                autoComplete="tel"
                placeholder="+33 6 12 34 56 78"
                helperText={t('auth.signIn.phoneHelp')}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoFocus
                fullWidth
            />
            {errorText}
        </SignInCard>
    ) : (
        <SignInCard
            title={t('auth.signIn.verifyPhone')}
            onSubmit={() =>
                run(async () => onSignIn(await checkCode(code.trim())))
            }
            actions={
                <Button type="submit" variant="contained" disabled={busy}>
                    {t('auth.signIn.continue')}
                </Button>
            }
        >
            <Typography fontSize={14}>
                {t('auth.signIn.codeSent', { phone: toE164(phone) })}{' '}
                <Link
                    component="button"
                    type="button"
                    onClick={() => {
                        setCode('')
                        setError(null)
                        setCheckCode(null)
                    }}
                >
                    {t('auth.signIn.changePhone')}
                </Link>
            </Typography>
            <TextField
                label={t('auth.signIn.code')}
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoFocus
                fullWidth
            />
            {errorText}
        </SignInCard>
    )

    return (
        <>
            {card}
            {/* Outside the steps: the verifier stays bound to it */}
            <div ref={recaptchaContainer} />
        </>
    )
}
