import type { Organization } from '../types/Organization'
import * as admin from 'firebase-admin'
import * as functions from 'firebase-functions'

export const getOrganization = async (
    organizationId: string
): Promise<Organization> => {
    // doc() accepts a path: "X/private/Y" would read another doc.
    if (
        typeof organizationId !== 'string' ||
        !organizationId ||
        organizationId.includes('/')
    ) {
        throw new functions.https.HttpsError(
            'invalid-argument',
            'Invalid organizationId.'
        )
    }
    const organizationDoc = await admin
        .firestore()
        .collection('organizations')
        .doc(organizationId)
        .get()

    if (!organizationDoc.exists) {
        throw new functions.https.HttpsError(
            'not-found',
            'Organization has not been found.'
        )
    }

    const organization = <Organization>organizationDoc.data()

    return {
        ...organization,
        id: organizationDoc.id,
    }
}
