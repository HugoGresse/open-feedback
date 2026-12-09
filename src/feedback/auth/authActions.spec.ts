import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { AppDispatch, RootState } from '../../store'

const auth = vi.hoisted(() => ({
    currentUser: null as { uid: string } | null,
    onAuthStateChanged: vi.fn(),
    signInAnonymously: vi.fn(() => new Promise(() => {})),
}))

vi.mock('../../firebase.ts', () => ({
    authProvider: auth,
}))
vi.mock('firebase/auth', () => ({
    onAuthStateChanged: auth.onAuthStateChanged,
    signInAnonymously: auth.signInAnonymously,
}))
vi.mock('../../utils/analytics/track', () => ({ trackLogin: vi.fn() }))
vi.mock('../../utils/alerting/createAlert', () => ({ createAlert: vi.fn() }))

const notLoggedIn = () =>
    ({
        auth: { isLogin: false, user: null, error: null },
    }) as unknown as RootState

// signIn keeps whether it started in its module: a fresh one per test
const loadSignIn = async () => {
    vi.resetModules()
    return (await import('./authActions')).signIn
}

beforeEach(() => {
    auth.currentUser = null
    auth.onAuthStateChanged.mockClear()
    auth.signInAnonymously.mockClear()
})

describe('signIn', () => {
    test('signs in anonymously once when dispatched again before the sign-in ends', async () => {
        const signIn = await loadSignIn()
        const dispatch = vi.fn() as unknown as AppDispatch

        signIn()(dispatch, notLoggedIn, undefined)
        signIn()(dispatch, notLoggedIn, undefined)

        expect(auth.signInAnonymously).toHaveBeenCalledTimes(1)
        expect(auth.onAuthStateChanged).toHaveBeenCalledTimes(1)
    })

    test('keeps the signed-in user without signing in anonymously', async () => {
        const signIn = await loadSignIn()
        auth.currentUser = { uid: 'u1' }
        const dispatch = vi.fn() as unknown as AppDispatch

        signIn()(dispatch, notLoggedIn, undefined)

        expect(auth.signInAnonymously).not.toHaveBeenCalled()
        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ payload: auth.currentUser })
        )
    })
})
