import type { QuerySnapshot } from 'firebase/firestore'

/**
 * Without connection, getDocs resolves with what the cache holds, often
 * nothing, instead of rejecting: an empty answer is only trusted from the server.
 */
export const requireServerAnswer = (snapshot: QuerySnapshot): QuerySnapshot => {
    if (snapshot.empty && snapshot.metadata.fromCache) {
        throw new Error('The database could not be reached.')
    }
    return snapshot
}

// From a snapshot of collection (when you use getDocs(collection(..))), convert it into a map of:
// {
//    id1: {...dataOfId1},
//    id2: {...dataOfId2}
// }
// The documents are cast to T: callers state the shape of the collection.
export const convertSnapshotToMap = <T extends { id: string }>(
    snapshot: QuerySnapshot
): Record<string, T> => {
    const map: Record<string, T> = {}
    requireServerAnswer(snapshot).forEach((doc) => {
        map[doc.id] = {
            ...doc.data(),
            id: doc.id,
        } as T
    })
    return map
}
