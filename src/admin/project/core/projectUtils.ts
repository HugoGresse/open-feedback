import { fireStoreMainInstance } from '../../../firebase.ts'
import { collection, doc, getDoc } from 'firebase/firestore'
import { isReservedEventId } from '../../../../functions/src/helpers/reservedEventIds.ts'

export const getNewProjectId = () => {
    return doc(collection(fireStoreMainInstance, 'projects')).id
}

// Not using Thunks (dispatch, etc)
export const doesProjectIdExistOrIsAllowed = (
    projectId: string
): Promise<boolean> => {
    if (isReservedEventId(projectId)) {
        return Promise.resolve(true)
    }

    return getDoc(doc(fireStoreMainInstance, 'projects', projectId))
        .then((result) => result.exists())
        .catch((error) => {
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.error(error)
            return true
        })
}
