import starlight from '@astrojs/starlight'
import { defineConfig } from 'astro/config'
import { GITHUB_URL, SITE_URL } from './src/config/site.ts'
import { sidebar } from './src/config/sidebar.ts'

export default defineConfig({
    site: SITE_URL,
    // Firebase Hosting serves help/index.html at /help/, and redirects /help.
    trailingSlash: 'always',
    vite: {
        // The .env files of the app, see src/config/env.ts
        envDir: '..',
        envPrefix: 'VITE_',
    },
    integrations: [
        starlight({
            title: 'OpenFeedback',
            logo: {
                light: './src/assets/logo-color.png',
                dark: './src/assets/logo-white.png',
                // The title stays in the link, for screen readers.
                alt: '',
                replacesTitle: true,
            },
            favicon: '/favicon-32x32.png',
            social: [{ icon: 'github', label: 'GitHub', href: GITHUB_URL }],
            defaultLocale: 'root',
            locales: {
                root: { label: 'English', lang: 'en' },
                fr: { label: 'Français', lang: 'fr' },
            },
            sidebar,
            // No horizontal scroll in the code blocks, on a phone above all.
            expressiveCode: { defaultProps: { wrap: true } },
            head: [
                {
                    tag: 'meta',
                    attrs: {
                        property: 'og:image',
                        content: `${SITE_URL}/og-image.png`,
                    },
                },
            ],
            customCss: ['./src/styles/docs.css'],
            editLink: { baseUrl: `${GITHUB_URL}/edit/main/website/` },
            // The app has its own 404.html, see firebase.json.
            disable404Route: true,
        }),
    ],
})
