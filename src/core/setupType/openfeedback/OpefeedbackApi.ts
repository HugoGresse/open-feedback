import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    type Firestore,
    getCountFromServer,
    getDoc,
    getDocs,
    serverTimestamp,
    setDoc,
} from 'firebase/firestore'
import { fireStoreMainInstance } from '../../../firebase.ts'
import { convertSnapshotToMap } from '../../../utils/firebaseUtils'
import type {
    NewSpeaker,
    NewTalk,
    Speaker,
    SpeakersMap,
    Talk,
    TalksMap,
} from '../../models'
import type { ProjectApi } from '../projectApi'

export class OpenfeedbackApi implements ProjectApi {
    projectId: string
    private readonly firestore: Firestore
    private readonly prefetched = new Map<string, Promise<unknown>>()

    constructor(
        projectId: string,
        firestore: Firestore = fireStoreMainInstance
    ) {
        this.projectId = projectId
        this.firestore = firestore
    }

    firestoreProject() {
        return doc(this.firestore, 'projects', this.projectId)
    }

    /**
     * Starts reads before they are asked for (before the project is even
     * loaded, on the voter pages): the next call of the matching method
     * resolves with the read already made, or makes it again if it failed.
     */
    prefetch({ talkId }: { talkId?: string }) {
        const reads: [string, () => Promise<unknown>][] = [
            talkId
                ? [`talk/${talkId}`, () => this.readTalk(talkId)]
                : ['talks', () => this.readTalks()],
            ['speakers', () => this.readSpeakers()],
        ]
        for (const [key, read] of reads) {
            const promise = read()
            // Not an unhandled rejection when never asked for
            promise.catch(() => {})
            this.prefetched.set(key, promise)
        }
    }

    private takePrefetched<T>(key: string, read: () => Promise<T>) {
        const prefetched = this.prefetched.get(key) as Promise<T> | undefined
        if (!prefetched) {
            return read()
        }
        this.prefetched.delete(key)
        return prefetched.catch(read)
    }

    getTalks(): Promise<TalksMap> {
        return this.takePrefetched('talks', () => this.readTalks())
    }

    private readTalks(): Promise<TalksMap> {
        return getDocs(collection(this.firestoreProject(), 'talks')).then(
            (talksSnapshot) => convertSnapshotToMap<Talk>(talksSnapshot)
        )
    }

    getTalk(talkId: string): Promise<TalksMap> {
        return this.takePrefetched(`talk/${talkId}`, () =>
            this.readTalk(talkId)
        )
    }

    private readTalk(talkId: string): Promise<TalksMap> {
        return getDoc(doc(this.firestoreProject(), 'talks', talkId)).then(
            (talkDoc) =>
                // An unknown id resolves to no talk instead of a talk without data
                talkDoc.exists()
                    ? {
                          [talkDoc.id]: {
                              id: talkDoc.id,
                              ...(talkDoc.data() as NewTalk),
                          },
                      }
                    : {}
        )
    }

    getSpeakers(): Promise<SpeakersMap> {
        return this.takePrefetched('speakers', () => this.readSpeakers())
    }

    private readSpeakers(): Promise<SpeakersMap> {
        return getDocs(collection(this.firestoreProject(), 'speakers')).then(
            (talksSnapshot) => convertSnapshotToMap<Speaker>(talksSnapshot)
        )
    }

    countSpeakers(): Promise<number> {
        return getCountFromServer(
            collection(this.firestoreProject(), 'speakers')
        ).then((snapshot) => snapshot.data().count)
    }

    addTalk(newTalk: NewTalk): Promise<string> {
        return addDoc(collection(this.firestoreProject(), 'talks'), {
            ...newTalk,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        }).then((docRef) => docRef.id)
    }

    removeTalk(talkId: string): Promise<void> {
        return deleteDoc(doc(this.firestoreProject(), 'talks', talkId))
    }

    editTalk(talk: Talk): Promise<void> {
        return setDoc(
            doc(this.firestoreProject(), 'talks', talk.id),
            {
                ...talk,
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        )
    }

    addSpeaker(speaker: NewSpeaker): Promise<string> {
        return addDoc(collection(this.firestoreProject(), 'speakers'), {
            ...speaker,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        }).then((docRef) => docRef.id)
    }

    removeSpeaker(speakerId: string): Promise<void> {
        return deleteDoc(doc(this.firestoreProject(), 'speakers', speakerId))
    }

    editSpeaker(speaker: Speaker): Promise<void> {
        return setDoc(
            doc(this.firestoreProject(), 'speakers', speaker.id),
            {
                ...speaker,
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        )
    }

    isReadOnly() {
        return false
    }
}
