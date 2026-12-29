import type { Strings } from './en.ts'

export const fr: Strings = {
    siteName: 'OpenFeedback',
    skipToContent: 'Aller au contenu',
    nav: {
        label: 'Principale',
        features: 'Fonctionnalités',
        docs: 'Documentation',
        contact: 'Contact',
        login: 'Se connecter',
        otherLanguage: 'English',
    },
    footer: {
        label: 'Pied de page',
        accessibility: 'Accessibilité',
        notice: 'Mentions légales',
        privacy: 'Confidentialité',
        terms: 'Conditions d’utilisation',
        api: 'API',
        openSource: 'Open source, sur GitHub',
    },
    home: {
        metaTitle:
            'OpenFeedback : l’avis du public sur les présentations de votre évènement',
        metaDescription:
            'Le public note et commente les présentations de votre conférence ou meetup depuis son téléphone, sans compte. Gratuit et open source.',
        title: 'Collectez des avis facilement',
        subtitle:
            'Pour les conférences, meetups, formations et tout évènement avec des présentations.',
        create: 'Créer votre évènement',
        demo: 'Voir la démo',
        heroImage:
            'Une présentation dans OpenFeedback sur un téléphone : des votes comme « Very interesting », avec leur nombre, et une échelle pour le rythme.',
        howTitle: 'Comment ça marche',
        how: [
            {
                title: 'Créez votre évènement',
                text: 'Ajoutez les présentations et les orateur·rice·s à la main, importez un fichier JSON, ou branchez le JSON de votre site.',
            },
            {
                title: 'Partagez un QR code',
                text: 'Un pour l’évènement, un par présentation : sur la dernière diapositive, aux murs, sur le site.',
            },
            {
                title: 'Le public vote',
                text: 'Chacun touche ce qu’il pense et laisse un commentaire. Vous lisez les résultats aussitôt.',
            },
        ],
        featuresTitle: 'Fonctionnalités',
        attendeesTitle: 'Pour le public',
        attendees: [
            {
                title: 'Rien à installer, pas de compte',
                text: 'La page s’ouvre dans le navigateur, et on peut voter tout de suite.',
            },
            {
                title: 'Trouver vite une présentation',
                text: 'La liste est triée par jour et par salle, avec une recherche.',
            },
            {
                title: 'Votes et commentaires',
                text: 'On voit les résultats, on soutient les commentaires des autres, et on peut changer d’avis.',
            },
            {
                title: 'Dans sa langue',
                text: 'L’interface est en français et en anglais. Vous pouvez traduire le bulletin de vote dans toutes les langues.',
            },
            {
                title: 'Clair ou sombre',
                text: 'La page suit le réglage du téléphone.',
            },
            {
                title: 'Signaler un commentaire',
                text: 'L’équipe d’organisation reçoit un e-mail avec un lien pour le modérer.',
            },
        ],
        organizersTitle: 'Pour l’organisation',
        organizers: [
            {
                title: 'Vos présentations, là où elles sont',
                text: 'Modifiez-les dans OpenFeedback, importez un fichier JSON, ou lisez-les depuis une URL JSON ou Hoverboard v2.',
            },
            {
                title: 'Votre bulletin de vote',
                text: 'Des pastilles, des échelles et des commentaires, dans l’ordre que vous voulez.',
            },
            {
                title: 'Vos couleurs',
                text: 'Logo, favicon et couleurs de l’évènement, et des QR codes à télécharger en PNG ou SVG.',
            },
            {
                title: 'Vous décidez de tout',
                text: 'Ouvrez les votes entre deux dates, cachez les résultats tant qu’on n’a pas voté puis rouvert la présentation, gardez les commentaires privés.',
            },
            {
                title: 'Modération',
                text: 'Cachez un commentaire, et affichez-le de nouveau si vous changez d’avis.',
            },
            {
                title: 'Résultats',
                text: 'Des statistiques, avec les présentations les plus votées et commentées, et des exports en JSON ou CSV.',
            },
            {
                title: 'Organisations',
                text: 'Plusieurs évènements, avec des membres, des rôles, un thème et un bulletin de vote en commun.',
            },
            {
                title: 'API REST et intégration',
                text: 'Créez des évènements, mettez à jour les présentations, lisez les votes, ou affichez une présentation dans votre application.',
            },
            {
                title: 'Open source',
                text: 'Lisez le code, modifiez-le, ou hébergez-le vous-même.',
            },
        ],
        images: {
            list: 'Les présentations d’une journée, par salle, avec les orateur·rice·s, et une recherche.',
            form: 'L’éditeur du bulletin de vote : le texte et le type de chaque choix, à réordonner ou à supprimer.',
            dashboard:
                'Les statistiques : nombre de votes et de votants, votes par heure.',
        },
        faqTitle: 'Questions',
        sponsorsTitle: 'Sponsors',
        sponsorsText:
            'Les sponsors font vivre le projet et aident à payer l’hébergement.',
        becomeSponsor: 'Devenir sponsor',
        faq: [
            {
                question: 'Combien ça coûte ?',
                answer: 'OpenFeedback est gratuit pour tout le monde aujourd’hui. Il y aura peut-être une offre payante un jour ; il restera gratuit pour les organisations à but non lucratif.',
            },
            {
                question: 'Est-ce que ça tient la charge ?',
                answer: 'OpenFeedback tourne sur Firebase et Google Cloud, qui ajoutent des serveurs selon le nombre de votes. Sunny Tech et BDX I/O l’ont utilisé avec 300 votants et 1 600 votes chacun en deux jours. Les pages de vote sont testées à chaque modification du code.',
            },
            {
                question: 'Est-ce que le décompte des votes est exact ?',
                answer: 'Les totaux des statistiques sont comptés sur les votes eux-mêmes, quand vous les ouvrez et au plus toutes les 15 minutes. Le nombre à côté de chaque choix d’une présentation est un compteur, mis à jour à chaque vote.',
            },
            {
                question: 'Comment avoir plus de votes ?',
                answer: 'Affichez le QR code de la présentation sur la dernière diapositive, pendant les questions. Mettez celui de l’évènement aux murs, sur les badges et sur le site. Après l’évènement, envoyez un rappel, et laissez les votes ouverts quelques jours de plus.',
            },
            {
                question: 'Est-ce que les évènements sont privés ?',
                answer: 'Non. Toute personne qui a le lien voit les présentations, les votes et les commentaires. Le site n’a pas de liste publique des évènements, et vous pouvez garder les commentaires pour l’équipe d’organisation.',
            },
            {
                question: 'Puis-je l’utiliser dans mon application ?',
                answer: 'Oui : affichez les pages dans une iframe ou une web view, ou utilisez l’API REST pour gérer les présentations ou, pour un évènement avec une URL JSON, lire les votes. Il existe aussi une bibliothèque Android, faite par la communauté.',
                link: { label: 'Voir comment', path: '/help/embed/' },
            },
            {
                question: 'Comment demander une fonctionnalité ?',
                answer: 'Ouvrez une issue sur GitHub, ou écrivez-nous.',
                link: { label: 'Contact', path: '/contact/' },
            },
        ],
    },
    contact: {
        title: 'Contact',
        metaDescription:
            'Écrivez à l’équipe d’OpenFeedback, ou ouvrez une issue sur GitHub.',
        intro: 'Une question, un problème, une idée ? Écrivez-nous.',
        attendees:
            'À propos d’une présentation ou d’un commentaire d’un évènement ? Son équipe d’organisation s’en occupe : contactez-la d’abord.',
        github: 'Pour un bug ou une idée, le mieux est une issue sur GitHub : tout le monde peut la voir et participer.',
        githubLink: 'Ouvrir une issue',
        email: 'Votre adresse e-mail',
        emailRule: 'Une adresse complète, avec un point après le @',
        message: 'Message',
        submit: 'Envoyer',
        sending: 'Envoi…',
        success: 'Message envoyé. Nous répondrons par e-mail.',
        error: 'Le message n’a pas été envoyé. Réessayez, ou ouvrez une issue sur GitHub.',
        noScript:
            'Le formulaire a besoin de JavaScript. Vous pouvez aussi ouvrir une issue sur GitHub.',
        unavailable:
            'Le formulaire n’est pas disponible sur cette version du site.',
        recaptcha:
            'Le formulaire utilise reCAPTCHA, de Google, contre le spam. Il se charge quand vous sélectionnez un champ.',
    },
    legal: {
        draft: 'Brouillon, non publié : il doit d’abord être complété et relu.',
    },
}
