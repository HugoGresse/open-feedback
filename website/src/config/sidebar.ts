import type { StarlightUserConfig } from '@astrojs/starlight/types'

type Sidebar = NonNullable<StarlightUserConfig['sidebar']>

/** The groups of the documentation, in the order of the menu and llms.txt. */
export const docsGroups = [
    {
        label: 'Start',
        fr: 'Démarrer',
        slugs: ['help'],
    },
    {
        label: 'Organizers',
        fr: 'Organiser',
        slugs: [
            'help/create-an-event',
            'help/talks-and-speakers',
            'help/voting-form',
            'help/share',
            'help/comments',
            'help/results',
            'help/organizations',
        ],
    },
    {
        label: 'Developers',
        fr: 'Développer',
        slugs: ['help/api', 'help/json-format', 'help/embed'],
    },
    {
        label: 'Self-hosting and contributing',
        fr: 'Héberger et contribuer',
        slugs: ['help/self-hosting', 'help/contributing'],
    },
]

export const sidebar: Sidebar = docsGroups.map(({ label, fr, slugs }) => ({
    label,
    translations: { fr },
    items: slugs,
}))
