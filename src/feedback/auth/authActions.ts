import {
    type AuthError,
    onAuthStateChanged,
    signInAnonymously,
} from 'firebase/auth'
import { authProvider } from '../../firebase.ts'
import { LOGIN_ERROR, LOGIN_SUCCESS, LOGOUT } from './authActionTypes'
import { getUserSelector, isLoggedSelector } from './authSelectors'
import { createAlert } from '../../utils/alerting/createAlert'
import { ALERT_FIREBASE_QUOTA_REACHED } from '../../utils/alerting/alerts'
import { trackLogin } from '../../utils/analytics/track'
import type { AppThunk } from '../../store'

// Signs in once per page: AppLayout dispatches signIn when it mounts, twice
// in development (React StrictMode). A second signInAnonymously before the
// first resolves creates a second anonymous user, and the user votes then
// load for one user with the other's credentials, which the security rules
// deny. The auth state observer dispatches every later change.
//
// The sign-in starts with the project request, not after it: Auth may not
// have read the stored user yet, so it waits for that before choosing to
// sign in anonymously (which would replace a signed-in organizer).
let hasSignInStarted = false

export const signIn = (): AppThunk => {
    return (dispatch, getState) => {
        if (hasSignInStarted || isLoggedSelector(getState())) {
            return
        }
        hasSignInStarted = true
        onAuthStateChanged(authProvider, (user) => {
            if (user) {
                // Another tab may have signed in another user meanwhile
                const formerUser = getUserSelector(getState())
                if (formerUser && formerUser.uid !== user.uid) {
                    dispatch({ type: LOGOUT })
                }
                dispatch({
                    type: LOGIN_SUCCESS,
                    payload: user,
                })
                trackLogin(true)
            } else {
                dispatch({
                    type: LOGOUT,
                })
            }
        })

        authProvider
            .authStateReady()
            .then(() => {
                if (authProvider.currentUser) {
                    dispatch({
                        type: LOGIN_SUCCESS,
                        payload: authProvider.currentUser,
                    })
                    return
                }
                return signInAnonymously(authProvider)
            })
            // Firebase Auth rejects with an AuthError
            .catch((error: AuthError) => {
                if (error.code === 'auth/too-many-requests') {
                    createAlert(ALERT_FIREBASE_QUOTA_REACHED)
                }
                dispatch({
                    type: LOGIN_ERROR,
                    payload: error,
                })
            })
    }
}
