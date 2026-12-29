interface Sponsor {
    name: string
    website: string
    logo: string
    tracking: string
}

/** Adds the sponsors to the list, which stays hidden without any. */
export const showSponsors = async (list: HTMLElement) => {
    try {
        const response = await fetch(list.dataset['sponsors'] ?? '')
        const { sponsors = [] } = (await response.json()) as {
            sponsors?: Sponsor[]
        }
        list.append(...sponsors.map(toItem))
        list.hidden = sponsors.length === 0
    } catch (error) {
        // biome-ignore lint/suspicious/noConsole: intentional log
        console.warn('The sponsors failed to load', error)
    }
}

const toItem = ({ name, website, logo, tracking }: Sponsor) => {
    const image = new Image()
    image.src = logo
    image.alt = name
    const link = document.createElement('a')
    link.href = website
    // The page goes away with the click: keepalive lets the request finish.
    link.addEventListener('click', () => {
        fetch(tracking, { keepalive: true }).catch(() => undefined)
    })
    link.append(image)
    const item = document.createElement('li')
    item.append(link)
    return item
}
