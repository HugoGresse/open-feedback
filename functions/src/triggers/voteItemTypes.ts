export const VOTE_ITEM_TYPE_BOOLEAN = 'boolean'
export const VOTE_ITEM_TYPE_TEXT = 'text'

const CACHE_DURATION_MS = 60_000

type VoteItemTypes = Map<string, string>

const cachedTypes = new Map<
    string,
    { types: VoteItemTypes; expiresAt: number }
>()

/** The types of the vote items of an event, by id. */
export const getVoteItemTypes = (
    project: FirebaseFirestore.DocumentData | undefined
): VoteItemTypes =>
    new Map(
        Array.isArray(project?.voteItems)
            ? project.voteItems.map((item) => [
                  String(item?.id),
                  String(item?.type ?? ''),
              ])
            : []
    )

/**
 * The type of a vote item, undefined when the event does not have it (any
 * more). Kept for a minute, not to read the event for each vote: the type of
 * an item never changes, the voting form gives a new id to the changed item.
 * An item missing from the kept ones may have just been added: read again.
 */
export const readVoteItemType = async (
    projectRef: FirebaseFirestore.DocumentReference,
    voteItemId: string
): Promise<string | undefined> => {
    const cached = cachedTypes.get(projectRef.path)
    if (cached && cached.expiresAt > Date.now()) {
        const type = cached.types.get(voteItemId)
        if (type) {
            return type
        }
    }
    const types = getVoteItemTypes((await projectRef.get()).data())
    cachedTypes.set(projectRef.path, {
        types,
        expiresAt: Date.now() + CACHE_DURATION_MS,
    })
    return types.get(voteItemId)
}
