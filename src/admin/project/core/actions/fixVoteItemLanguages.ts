import type { VoteItem } from '../../../../core/models'

/**
 * We need to cleanup vote items when an additional language has been added, used and then removed from an event.
 *
 * @param languages project languages
 * @param voteItems vote items of a project
 */
export const fixVoteItemLanguages = (
    languages: string[] | undefined,
    voteItems: VoteItem[]
): { voteItems?: VoteItem[] } => {
    if (!languages || !voteItems || voteItems.length === 0) {
        return {}
    }

    const keepLanguages = <T extends { languages?: Record<string, unknown> }>(
        translated: T
    ): T =>
        translated.languages
            ? {
                  ...translated,
                  languages: Object.fromEntries(
                      Object.entries(translated.languages).filter(
                          ([language]) => languages.includes(language)
                      )
                  ),
              }
            : translated

    return {
        voteItems: voteItems.map((item) => ({
            ...keepLanguages(item),
            ...(item.scale && { scale: keepLanguages(item.scale) }),
        })),
    }
}
