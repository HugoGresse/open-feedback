import type { AuthError } from 'firebase/auth'
import type { AuthUser } from '../../core/models'
import {
    type AuthAction,
    LOGIN_ERROR,
    LOGIN_SUCCESS,
    LOGOUT,
} from './authActionTypes'

export interface AuthState {
    user: AuthUser | null
    isLogin: boolean
    /** A user left, for instance signed out by the admin in another tab. */
    isSignedOut: boolean
    error: AuthError | null
}

const initState: AuthState = {
    user: null,
    isLogin: false,
    isSignedOut: false,
    error: null,
}

export const authReducer = (
    state: AuthState = initState,
    action: AuthAction
): AuthState => {
    switch (action.type) {
        case LOGIN_SUCCESS:
            return {
                ...state,
                isLogin: true,
                isSignedOut: false,
                user: action.payload,
            }
        case LOGOUT:
            return {
                ...state,
                isLogin: false,
                isSignedOut: state.isSignedOut || !!state.user,
                user: null,
            }
        case LOGIN_ERROR:
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.error(action.payload)
            return {
                ...state,
                error: action.payload,
            }
        default:
            return state
    }
}
