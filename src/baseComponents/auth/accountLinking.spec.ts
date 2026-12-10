import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { GithubAuthProvider, type User } from 'firebase/auth'
import {
    AccountLinkRequired,
    accountUsesEmail,
    linkMethods,
    linkPendingCredential,
    type PendingLink,
    pendingLinkFromError,
    savePendingLink,
    signInAndLink,
    takePendingLink,
} from './accountLinking'
import { isLinkingAccount } from './linkingGate'
import { signInErrorKey } from './authErrorMessage'

const pending: PendingLink = {
    email: 'Ada@Example.com',
    providerId: 'github.com',
    credential: GithubAuthProvider.credential('github-token'),
}

const user = (email: string | null, providerEmails: string[] = []) =>
    ({
        uid: 'existing',
        email,
        providerData: providerEmails.map((providerEmail) => ({
            email: providerEmail,
        })),
    }) as unknown as User

// sessionStorage is a browser API: an in-memory one for node
const storage = new Map<string, string>()
beforeEach(() => {
    storage.clear()
    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
    })
})
afterEach(() => {
    vi.unstubAllGlobals()
})

describe('pendingLinkFromError', () => {
    test('reads the email and the credential', () => {
        const error = {
            code: 'auth/account-exists-with-different-credential',
            customData: {
                email: 'ada@example.com',
                _tokenResponse: {
                    providerId: 'github.com',
                    oauthAccessToken: 'github-token',
                },
            },
        }

        const link = pendingLinkFromError(error, 'github.com')

        expect(link?.email).toBe('ada@example.com')
        expect(link?.providerId).toBe('github.com')
        expect(link?.credential.accessToken).toBe('github-token')
    })

    test('null for another error', () => {
        expect(
            pendingLinkFromError(
                { code: 'auth/popup-closed-by-user' },
                'github.com'
            )
        ).toBeNull()
    })

    test('null without email or credential', () => {
        const code = 'auth/account-exists-with-different-credential'
        expect(
            pendingLinkFromError({ code, customData: {} }, 'github.com')
        ).toBeNull()
        expect(
            pendingLinkFromError(
                { code, customData: { email: 'ada@example.com' } },
                'github.com'
            )
        ).toBeNull()
    })
})

test('AccountLinkRequired keeps the Firebase message', () => {
    expect(signInErrorKey(new AccountLinkRequired(pending))).toBe(
        'otherProvider'
    )
})

describe('linkMethods', () => {
    test('all methods but the pending one when Firebase does not tell', () => {
        expect(linkMethods([], 'github.com')).toEqual(['google', 'email'])
        expect(linkMethods([], 'google.com')).toEqual(['github', 'email'])
    })

    test('only the methods Firebase knows for the email', () => {
        expect(linkMethods(['password'], 'github.com')).toEqual(['email'])
        expect(linkMethods(['google.com', 'phone'], 'github.com')).toEqual([
            'google',
        ])
    })

    test('the pending one when the account only has it', () => {
        expect(linkMethods(['github.com'], 'github.com')).toEqual(['github'])
        expect(linkMethods(['github.com', 'password'], 'github.com')).toEqual([
            'email',
        ])
    })
})

describe('accountUsesEmail', () => {
    test('matches the account or a provider email, ignoring case', () => {
        expect(accountUsesEmail(user('ada@example.com'), pending.email)).toBe(
            true
        )
        expect(
            accountUsesEmail(
                user(null, ['other@example.com', ' ADA@example.com']),
                pending.email
            )
        ).toBe(true)
        expect(accountUsesEmail(user('bob@example.com'), pending.email)).toBe(
            false
        )
    })
})

describe('linkPendingCredential', () => {
    test('links the credential to the account of the email', async () => {
        const linked = user('ada@example.com')
        const link = vi.fn(async () => ({ user: linked }))

        const result = await linkPendingCredential(
            user('ada@example.com'),
            pending,
            link as never
        )

        expect(result).toEqual({ status: 'linked', user: linked })
        expect(link).toHaveBeenCalledWith(expect.anything(), pending.credential)
    })

    test('links nothing to another account', async () => {
        const other = user('bob@example.com')
        const link = vi.fn()

        const result = await linkPendingCredential(other, pending, link)

        expect(result).toEqual({ status: 'wrongAccount', user: other })
        expect(link).not.toHaveBeenCalled()
    })

    test('reports a failed link, the user stays signed in', async () => {
        const existing = user('ada@example.com')
        const error = { code: 'auth/provider-already-linked' }
        const link = vi.fn(async () => {
            throw error
        })

        const result = await linkPendingCredential(
            existing,
            pending,
            link as never
        )

        expect(result).toEqual({ status: 'linkFailed', user: existing, error })
    })
})

describe('signInAndLink', () => {
    test('signs in, then links, while isLinkingAccount is true', async () => {
        const existing = user('ada@example.com')
        const steps: string[] = []
        const signIn = vi.fn(async () => {
            steps.push(`signIn linking=${isLinkingAccount()}`)
            return existing
        })
        const link = vi.fn(async () => {
            steps.push(`link linking=${isLinkingAccount()}`)
            return { user: existing }
        })

        const result = await signInAndLink(pending, signIn, link as never)

        expect(result).toEqual({ status: 'linked', user: existing })
        expect(steps).toEqual(['signIn linking=true', 'link linking=true'])
        expect(isLinkingAccount()).toBe(false)
        // The tokens are stored only for a redirect
        expect(storage.size).toBe(0)
    })

    test('a failed sign-in leaves nothing behind', async () => {
        const error = { code: 'auth/popup-closed-by-user' }

        await expect(
            signInAndLink(pending, async () => {
                throw error
            })
        ).rejects.toBe(error)
        expect(isLinkingAccount()).toBe(false)
        expect(takePendingLink()).toBeNull()
    })
})

describe('savePendingLink and takePendingLink', () => {
    test('keep the pending link through a redirect', () => {
        savePendingLink(pending)
        expect(isLinkingAccount()).toBe(true)

        const stored = takePendingLink()

        expect(stored?.email).toBe(pending.email)
        expect(stored?.providerId).toBe('github.com')
        expect(stored?.credential.accessToken).toBe('github-token')
        expect(isLinkingAccount()).toBe(false)
        expect(takePendingLink()).toBeNull()
    })

    test('drops an unreadable entry', () => {
        storage.set('openfeedback.pendingAccountLink', '{"email":1}')

        expect(takePendingLink()).toBeNull()
        expect(isLinkingAccount()).toBe(false)
    })
})
