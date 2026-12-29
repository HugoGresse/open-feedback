---

title: Présentations et orateur·rice·s
description: Ajouter des présentations et des orateur·rice·s à la main, ou les importer d’un fichier JSON.
---

Cette page concerne les évènements qui gardent leurs présentations dans OpenFeedback. Si les vôtres viennent d’une URL JSON ou de Hoverboard, modifiez-les à la source.

## À la main

Dans **Orateurs**, choisissez **Ajouter un orateur·rice**. Seul le nom est obligatoire. Vous pouvez ajouter une photo (JPEG ou PNG de moins de 20 Mo, ou SVG de moins de 5 Mo) et le lien d’un profil sur un réseau social.

Dans **Présentations**, choisissez **Ajouter des présentations**. Seul le titre est obligatoire.

- **Heure de début** et **Heure de fin** placent la présentation dans sa journée.
- **Titre de la salle** est le nom de la salle ou du parcours.
- **Mots clés** aide à trouver la présentation.
- **Orateur·rice·s** la relie aux personnes ajoutées avant.

## Importer un fichier JSON

Vous pouvez importer un fichier dans un évènement existant, autant de fois que vous voulez. Dans **Présentations** ou **Orateurs**, ouvrez la flèche à côté du bouton d’ajout et choisissez **Importer un fichier JSON**. Ou dans **Paramètres**, choisissez **Importer des présentations et orateurs**. Collez le contenu ou sélectionnez le fichier, au [format JSON](/fr/help/json-format/), puis vérifiez le résumé avant de confirmer.

OpenFeedback compare les identifiants :

- Un identifiant absent de l’évènement : la présentation ou la personne est ajoutée.
- Un identifiant déjà présent : les champs remplis dans le fichier remplacent les champs actuels. Les champs absents ou vides sont gardés. Une liste vide (`[]`) vide la liste actuelle.
- Ce qui n’est pas dans le fichier reste dans l’évènement. Les votes sont gardés.

## Depuis votre propre outil

L’[API](/fr/help/api/) crée et met à jour les présentations et les orateur·rice·s, une par une.

## Avant de supprimer une présentation

Ses votes restent dans la base de données. Si vous ajoutez par un import une présentation avec le même identifiant, elle les retrouve.
