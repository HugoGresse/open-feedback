import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RecaptchaVerifier, type User } from 'firebase/auth'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { authProvider } from '../../firebase.ts'
import { SignInCard } from './SignInCard.tsx'
import { useSignInAction } from './useSignInAction.ts'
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
    const { busy, error, setError, run } = useSignInAction()
    const recaptchaContainer = useRef<HTMLDivElement>(null)
    const verifier = useRef<RecaptchaVerifier | null>(null)

    useEffect(
        () => () => {
            verifier.current?.clear()
            verifier.current = null
        },
        []
    )

    const errorText = error && (
        <Typography color="error" role="alert" sx={{ fontSize: 14 }}>
            {error}
        </Typography>
    )

    const card = !checkCode ? (
        <SignInCard
            key="number"
            title={t('auth.signIn.enterPhone')}
            onSubmit={() => {
                const number = toE164(phone)
                if (!number) {
                    setError(t('auth.signIn.errors.invalidPhone'))
                    return
                }
                run(async () => {
                    // Invisible reCAPTCHA: if its challenge is dismissed the
                    // send never settles, so Cancel stays enabled
                    verifier.current ??= new RecaptchaVerifier(
                        authProvider,
                        recaptchaContainer.current as HTMLDivElement,
                        { size: 'invisible' }
                    )
                    const check = await sendPhoneCode(number, verifier.current)
                    setCheckCode(() => check)
                })
            }}
            actions={
                <>
                    <Button onClick={onCancel}>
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
                required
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
            key="code"
            title={t('auth.signIn.verifyPhone')}
            onSubmit={() =>
                run(async () => onSignIn(await checkCode(code.trim())))
            }
            actions={
                <>
                    <Button onClick={onCancel}>
                        {t('auth.signIn.cancel')}
                    </Button>
                    <Button type="submit" variant="contained" disabled={busy}>
                        {t('auth.signIn.continue')}
                    </Button>
                </>
            }
        >
            <Typography sx={{ fontSize: 14 }}>
                {t('auth.signIn.codeSent', { phone: toE164(phone) })}{' '}
                <Link
                    component="button"
                    type="button"
                    disabled={busy}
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
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                autoComplete="one-time-code"
                required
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
            {/* Outside the steps, the verifier stays bound to it */}
            <div ref={recaptchaContainer} />
        </>
    )
}
