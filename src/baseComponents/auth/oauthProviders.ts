import { GithubAuthProvider, GoogleAuthProvider } from 'firebase/auth'

/** The popup providers of the sign-in form */
export const oauthProviders = {
    'google.com': {
        name: 'Google',
        create: () => new GoogleAuthProvider(),
        credentialFromError: GoogleAuthProvider.credentialFromError,
    },
    'github.com': {
        name: 'GitHub',
        create: () => new GithubAuthProvider(),
        credentialFromError: GithubAuthProvider.credentialFromError,
    },
}
export type OAuthProviderId = keyof typeof oauthProviders

export const isOAuthProviderId = (
    id: string | null | undefined
): id is OAuthProviderId => !!id && Object.hasOwn(oauthProviders, id)
