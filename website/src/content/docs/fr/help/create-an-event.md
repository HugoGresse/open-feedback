---

title: Créer un évènement
description: Les étapes pour créer un évènement, son identifiant, et d’où viennent ses présentations.
---

[Connectez-vous à l’administration](/admin/) avec Google, GitHub, une adresse e-mail ou un numéro de téléphone, puis choisissez **Créer un nouvel événement**. Avec une adresse e-mail, ouvrez d’abord le lien de vérification que vous recevez.

## 1. Le nom et l’identifiant

L’identifiant est la fin de l’adresse de votre évènement : `openfeedback.io/<identifiant>`. OpenFeedback en propose un au hasard. Pour choisir le vôtre, écrivez d’abord le nom de l’évènement, puis sélectionnez l’identifiant affiché dessous.

- Il a au moins 3 caractères : des minuscules sans accent, des chiffres et des tirets.
- Il ne doit pas être déjà pris par un autre évènement.
- **Vous ne pourrez pas le changer**, et il est dans vos QR codes.

L’identifiant n’est pas un mot de passe. S’il est court, il est facile à lire, et facile à deviner.

## 2. D’où viennent les présentations

Vous ne pourrez pas changer ce choix.

| Choix                                        | Quand                                                                | Modifiables dans OpenFeedback |
| -------------------------------------------- | -------------------------------------------------------------------- | ----------------------------- |
| **Base de donnée OpenFeedback (par défaut)** | Vous saisissez les présentations, ou utilisez l’[API](/fr/help/api/) | Oui                           |
| **Importer un fichier JSON**                 | Vous avez un fichier avec toutes les présentations                   | Oui                           |
| **JSON API URL**                             | Votre site publie un fichier JSON toujours à jour                    | Non, à la source              |
| **Hoverboard v2 Firestore**                  | Votre site utilise Hoverboard v2                                     | Non, à la source              |

Le [format JSON](/fr/help/json-format/) est le même pour un fichier et pour une URL.

Si vous créez l’évènement depuis une [organisation](/fr/help/organizations/), laissez **Utiliser les paramètres de l’organisation** activé. Le thème, le bulletin de vote et les langues sont copiés. Sans cette option, l’évènement ne fait pas partie de l’organisation.

## 3. Les dates de vote et le thème

Dans **Évènement & thème** :

- Ajoutez le logo, le favicon et les couleurs de l’évènement.
- Ajoutez le lien de votre programme.
- Activez **Restreindre la date de début/fin des votes** pour choisir quand on peut voter. Laissez quelques jours après l’évènement.

Dans **Paramètres** :

- Ajoutez les autres langues du bulletin de vote.
- Cachez les résultats d’une présentation tant qu’on n’a pas voté puis rouvert la page, ou gardez les [commentaires privés](/fr/help/comments/).

## Supprimer un évènement

**Paramètres**, puis **Supprimer l’évènement**. Les présentations, les votes et les images sont supprimés. C’est définitif : [exportez les résultats](/fr/help/results/) avant.
