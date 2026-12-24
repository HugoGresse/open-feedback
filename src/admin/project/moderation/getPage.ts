/** The items of a page, the last one when `page` is past the end. */
export const getPage = <Item>(
    items: Item[],
    page: number,
    itemsPerPage: number
) => {
    const pageCount = Math.ceil(items.length / itemsPerPage)
    const shownPage = Math.max(1, Math.min(page, pageCount))
    const start = (shownPage - 1) * itemsPerPage
    return {
        items: items.slice(start, start + itemsPerPage),
        page: shownPage,
        pageCount,
    }
}
