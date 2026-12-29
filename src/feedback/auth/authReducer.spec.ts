import { expect, test } from 'vitest'
import type { AuthUser } from '../../core/models'
import { LOGIN_SUCCESS, LOGOUT } from './authActionTypes'
import { authReducer } from './authReducer'

const signedIn = authReducer(undefined, {
    type: LOGIN_SUCCESS,
    payload: { uid: 'u1' } as AuthUser,
})

test('tells a user who left from one who did not sign in yet', () => {
    // Firebase Auth first reports that nobody is signed in
    const notSignedInYet = authReducer(undefined, { type: LOGOUT })
    expect(notSignedInYet.isSignedOut).toBe(false)

    const signedOut = authReducer(signedIn, { type: LOGOUT })
    expect(signedOut.isSignedOut).toBe(true)
    expect(authReducer(signedOut, { type: LOGOUT }).isSignedOut).toBe(true)
})

test('is no longer signed out with the next user', () => {
    const signedInAgain = authReducer(authReducer(signedIn, { type: LOGOUT }), {
        type: LOGIN_SUCCESS,
        payload: { uid: 'u2' } as AuthUser,
    })
    expect(signedInAgain).toMatchObject({
        isSignedOut: false,
        user: { uid: 'u2' },
    })
})
