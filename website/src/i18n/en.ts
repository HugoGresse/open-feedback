export const en = {
    siteName: 'OpenFeedback',
    skipToContent: 'Skip to content',
    nav: {
        label: 'Main',
        features: 'Features',
        docs: 'Documentation',
        contact: 'Contact',
        login: 'Sign in',
        otherLanguage: 'Français',
    },
    footer: {
        label: 'Footer',
        accessibility: 'Accessibility',
        notice: 'Legal notice',
        privacy: 'Privacy',
        terms: 'Terms of use',
        api: 'API',
        openSource: 'Open source, on GitHub',
    },
    home: {
        metaTitle: 'OpenFeedback: feedback on the talks of your event',
        metaDescription:
            'Attendees rate and comment the talks of your conference or meetup from their phone, without an account. Free and open source.',
        title: 'Collect feedback easily',
        subtitle:
            'For conferences, meetups, trainings and every event with talks.',
        create: 'Create your event',
        demo: 'See the demo',
        heroImage:
            'A talk in OpenFeedback on a phone: votes such as “Very interesting”, with their number, and a scale for the pace.',
        howTitle: 'How it works',
        how: [
            {
                title: 'Create your event',
                text: 'Add talks and speakers by hand, import a JSON file, or connect the JSON of your website.',
            },
            {
                title: 'Share a QR code',
                text: 'One for the event, one for each talk: on the last slide, on the walls, on the website.',
            },
            {
                title: 'Attendees vote',
                text: 'They tap what they think and leave a comment. You read the results right away.',
            },
        ],
        featuresTitle: 'Features',
        attendeesTitle: 'For attendees',
        attendees: [
            {
                title: 'Nothing to install, no account',
                text: 'The page opens in the browser, and they can vote at once.',
            },
            {
                title: 'Find a talk quickly',
                text: 'The list is sorted by day and track, with a search.',
            },
            {
                title: 'Votes and comments',
                text: 'They see the results, up-vote the comments of others, and can change their mind.',
            },
            {
                title: 'In their language',
                text: 'The interface is in English and French. You can translate the voting form into any language.',
            },
            {
                title: 'Light or dark',
                text: 'The page follows the setting of the phone.',
            },
            {
                title: 'Report a comment',
                text: 'The organizers get an email with a link to moderate it.',
            },
        ],
        organizersTitle: 'For organizers',
        organizers: [
            {
                title: 'Your talks, from where they are',
                text: 'Edit them in OpenFeedback, import a JSON file, or read them from a JSON URL or from Hoverboard v2.',
            },
            {
                title: 'Your voting form',
                text: 'Chips, scales and comments, in the order you want.',
            },
            {
                title: 'Your colors',
                text: 'Logo, favicon and colors of the event, and QR codes to download as PNG or SVG.',
            },
            {
                title: 'You decide when and what',
                text: 'Open the votes between two dates, hide the results until people have voted and come back, keep the comments private.',
            },
            {
                title: 'Moderation',
                text: 'Hide a comment, and show it again if you change your mind.',
            },
            {
                title: 'Results',
                text: 'A dashboard with the most voted and most commented talks, and exports as JSON or CSV.',
            },
            {
                title: 'Organizations',
                text: 'Several events, with shared members, roles, theme and voting form.',
            },
            {
                title: 'REST API and embedding',
                text: 'Create events, update talks, read the votes, or show a talk in your own app.',
            },
            {
                title: 'Open source',
                text: 'Read the code, change it, or host it yourself.',
            },
        ],
        images: {
            list: 'The talks of a day, by track, with their speakers, and a search.',
            form: 'The editor of the voting form: the text and the type of each choice, to reorder or remove.',
            dashboard:
                'The dashboard: number of votes and voters, votes per hour.',
        },
        faqTitle: 'Questions',
        sponsorsTitle: 'Sponsors',
        sponsorsText:
            'Sponsors keep the project alive and help to pay for the hosting.',
        becomeSponsor: 'Become a sponsor',
        faq: [
            {
                question: 'How much does it cost?',
                answer: 'OpenFeedback is free for everyone today. There may be a paid plan one day; it will stay free for non-profit organizations.',
            },
            {
                question: 'Will it scale?',
                answer: 'It runs on Firebase and Google Cloud, which add servers as people vote. Sunny Tech and BDX I/O used it with 300 voters and 1,600 votes each in two days. The tests of the voting pages run on every code change.',
            },
            {
                question: 'Is the vote count accurate?',
                answer: 'The totals of the dashboard are counted from the votes themselves, when you open it and at most every 15 minutes. The number next to each choice of a talk is a counter, updated on each vote.',
            },
            {
                question: 'How do I get more votes?',
                answer: 'Show the QR code of the talk on the last slide, during the questions. Put the one of the event on the walls, the badges and the website. After the event, send a reminder, and leave the votes open for a few more days.',
            },
            {
                question: 'Are events private?',
                answer: 'No. Anyone who has the link can see the talks, the votes and the comments. The site has no public list of events, and you can keep the comments for the organizers only.',
            },
            {
                question: 'Can I use it in my own app?',
                answer: 'Yes: show the pages in an iframe or a web view, or use the REST API to manage the talks or, for an event with a JSON URL, to read the votes. There is also an Android library, made by the community.',
                link: { label: 'Read how', path: '/help/embed/' },
            },
            {
                question: 'How do I ask for a feature?',
                answer: 'Open an issue on GitHub, or write to us.',
                link: { label: 'Contact', path: '/contact/' },
            },
        ],
    },
    contact: {
        title: 'Contact',
        metaDescription:
            'Write to the OpenFeedback team, or open an issue on GitHub.',
        intro: 'A question, a problem, an idea? Write to us.',
        attendees:
            'About a talk or a comment of an event? Its organizers manage it: ask them first.',
        github: 'For a bug or an idea, an issue on GitHub is best: others can see it and take part.',
        githubLink: 'Open an issue',
        email: 'Your email address',
        emailRule: 'A full address, with a dot after the @',
        message: 'Message',
        submit: 'Send',
        sending: 'Sending…',
        success: 'Message sent. We will answer by email.',
        error: 'The message was not sent. Try again, or open an issue on GitHub.',
        noScript:
            'The form needs JavaScript. You can also open an issue on GitHub.',
        unavailable: 'The form is not available on this version of the site.',
        recaptcha:
            'The form uses reCAPTCHA, by Google, to stop spam. It loads when you select a field.',
    },
    legal: {
        draft: 'Draft, not published: it has to be completed and reviewed first.',
    },
}

export type Strings = typeof en
