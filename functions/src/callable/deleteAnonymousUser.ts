import { onCall, HttpsError } from 'firebase-functions/v2/https'
import * as admin from 'firebase-admin'
import type { Auth } from 'firebase-admin/auth'
import { assertUserAuthenticated } from '../helpers/assertUserAuthenticated'

type AccountAuth = Pick<Auth, 'verifyIdToken' | 'getUser' | 'deleteUser'>

/**
 * Deletes the anonymous account `idToken` belongs to, and nothing else: the
 * token must be valid and issued to an anonymous sign-in, and the account must
 * still have no provider (it may have been upgraded since the token was
 * issued). Returns the deleted uid.
 */
export const deleteAnonymousAccount = async (
    auth: AccountAuth,
    idToken: unknown
): Promise<string> => {
    if (typeof idToken !== 'string' || !idToken) {
        throw new HttpsError('invalid-argument', 'idToken is required')
    }
    let uid: string
    try {
        const decoded = await auth.verifyIdToken(idToken)
        if (decoded.firebase.sign_in_provider !== 'anonymous') {
            throw new HttpsError(
                'permission-denied',
                'Not an anonymous account'
            )
        }
        uid = decoded.uid
    } catch (error) {
        if (error instanceof HttpsError) {
            throw error
        }
        throw new HttpsError('unauthenticated', 'Invalid idToken')
    }
    const user = await auth.getUser(uid)
    if (user.providerData.length > 0) {
        throw new HttpsError('permission-denied', 'Not an anonymous account')
    }
    await auth.deleteUser(uid)
    return uid
}

/**
 * Cleans up the anonymous account a user left when signing in to an existing
 * account (anonymous upgrade merge conflict). The client cannot do it: the
 * anonymous user is not current anymore, and deleting an account from the
 * client needs a sign-in of less than five minutes, which a persisted
 * anonymous session rarely has. The Admin SDK has no such rule.
 */
export const deleteAnonymousUser = onCall(async (request) => {
    const callerUid = assertUserAuthenticated(request)
    const deletedUid = await deleteAnonymousAccount(
        admin.auth(),
        request.data?.idToken
    )
    console.log(`User ${callerUid} deleted its anonymous account ${deletedUid}`)
    return 'Delete successful'
})
