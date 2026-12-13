import {
    type DocumentReference,
    type DocumentSnapshot,
    type FirestoreError,
    getDoc,
    onSnapshot,
} from 'firebase/firestore'

interface VoteResultObserver {
    next: (snapshot: DocumentSnapshot) => void
    error: (error: FirestoreError) => void
}

/**
 * A listener on the vote results of a talk, started before the talk page
 * asks for them, then taken over by the page: the snapshot already received
 * first, then the next ones, from that one listener. A second listener would
 * deliver, after the page is ready, a first snapshot as old as the
 * prefetched one, replacing the votes cast meanwhile by the voter
 * (INCREMENT_VOTE_LOCALLY).
 */
export class VoteResultListener {
    private snapshot: DocumentSnapshot | null = null
    private error: FirestoreError | null = null
    private observer: VoteResultObserver | null = null
    private firstResult: Promise<DocumentSnapshot> | null = null
    private stopTimer: ReturnType<typeof setTimeout> | undefined
    private readonly unsubscribe: () => void

    constructor(private readonly ref: DocumentReference) {
        this.unsubscribe = onSnapshot(
            ref,
            (snapshot) => {
                this.snapshot = snapshot
                this.observer?.next(snapshot)
            },
            (error) => {
                this.error = error
                this.observer?.error(error)
            }
        )
    }

    /**
     * Live results: returns the function that releases them. The listener
     * stops a moment after, unless observed again meanwhile, as when React
     * StrictMode runs the effect of the talk page twice in development: a
     * new listener would deliver, after the page is ready, its first
     * snapshot.
     */
    observe(observer: VoteResultObserver): () => void {
        clearTimeout(this.stopTimer)
        this.observer = observer
        if (this.error) {
            observer.error(this.error)
        } else if (this.snapshot) {
            observer.next(this.snapshot)
        }
        return this.release
    }

    private release = () => {
        this.observer = null
        this.stopTimer = setTimeout(this.stop)
    }

    /**
     * The results read once, as getDoc does, the same for every call: a
     * snapshot from the cache only (offline) gives way to getDoc, which
     * fails then.
     */
    first(): Promise<DocumentSnapshot> {
        this.firstResult ??= new Promise((resolve, reject) => {
            this.observe({
                next: (snapshot) => {
                    this.stop()
                    if (snapshot.metadata.fromCache) {
                        getDoc(this.ref).then(resolve, reject)
                    } else {
                        resolve(snapshot)
                    }
                },
                error: (error) => {
                    this.stop()
                    reject(error)
                },
            })
        })
        return this.firstResult
    }

    stop = () => {
        clearTimeout(this.stopTimer)
        this.observer = null
        this.unsubscribe()
    }
}

// The vote results of the talk of a talk page, read alongside the project
let prefetched: {
    projectId: string
    talkId: string
    listener: VoteResultListener
} | null = null

export const prefetchVoteResult = (
    projectId: string,
    talkId: string,
    ref: DocumentReference
) => {
    discardPrefetchedVoteResult()
    prefetched = { projectId, talkId, listener: new VoteResultListener(ref) }
}

/**
 * The prefetched listener of this talk; null for another talk. It stays
 * available until the next task, for the second run of the effect of the
 * talk page under React StrictMode.
 */
export const takePrefetchedVoteResult = (
    projectId: string,
    talkId: string
): VoteResultListener | null => {
    const taken = prefetched
    if (taken?.projectId === projectId && taken.talkId === talkId) {
        setTimeout(() => {
            if (prefetched === taken) {
                prefetched = null
            }
        })
        return taken.listener
    }
    discardPrefetchedVoteResult()
    return null
}

export const discardPrefetchedVoteResult = () => {
    prefetched?.listener.stop()
    prefetched = null
}
