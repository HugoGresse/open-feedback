import type { ReactNode } from 'react'
import Button from '@mui/material/Button'
import { mdiEmail, mdiGithub, mdiPhone } from '@mdi/js'

export type SignInMethod = 'google' | 'github' | 'email' | 'phone'

// The Google "G" in its brand colors
const GoogleIcon = () => (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
        <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
    </svg>
)

const MdiIcon = ({ path }: { path: string }) => (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path fill="currentColor" d={path} />
    </svg>
)

// Colors and icons of the firebaseui buttons this replaces
const looks: Record<
    SignInMethod,
    { background: string; color: string; icon: ReactNode }
> = {
    google: { background: '#ffffff', color: '#757575', icon: <GoogleIcon /> },
    github: {
        background: '#333333',
        color: '#ffffff',
        icon: <MdiIcon path={mdiGithub} />,
    },
    email: {
        background: '#db4437',
        color: '#ffffff',
        icon: <MdiIcon path={mdiEmail} />,
    },
    phone: {
        background: '#02bd7e',
        color: '#ffffff',
        icon: <MdiIcon path={mdiPhone} />,
    },
}

export const ProviderButton = ({
    method,
    label,
    disabled,
    onClick,
}: {
    method: SignInMethod
    label: string
    disabled?: boolean
    onClick: () => void
}) => {
    const { background, color, icon } = looks[method]
    return (
        <Button
            variant="contained"
            disabled={disabled}
            onClick={onClick}
            startIcon={icon}
            className={`signIn-${method}`}
            sx={{
                width: '100%',
                maxWidth: 220,
                minHeight: 40,
                px: 2,
                justifyContent: 'flex-start',
                textAlign: 'left',
                lineHeight: 1.3,
                textTransform: 'none',
                fontSize: 14,
                fontWeight: 500,
                backgroundColor: background,
                color,
                '& .MuiButton-startIcon': { mr: 2, ml: 0 },
                '&:hover': { backgroundColor: background, opacity: 0.92 },
            }}
        >
            {label}
        </Button>
    )
}
