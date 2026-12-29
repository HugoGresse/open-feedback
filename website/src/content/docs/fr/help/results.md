---

title: Résultats et exports
description: Lire les statistiques, et exporter les votes et les commentaires en JSON ou CSV.
---

## Statistiques

**Statistiques** affiche :

- le nombre de votes, de votants et de commentaires, et les votes par heure,
- les présentations les plus votées, les plus commentées et les moins votées,
- une carte par échelle du bulletin de vote.

Les nombres de la première carte sont comptés sur les votes quand vous ouvrez la page, au plus toutes les 15 minutes. Ceux des présentations sont mis à jour à chaque vote.

Ils ne comptent pas la même chose. Dans la première carte, les commentaires sont à part des votes. Dans le classement des présentations, les pastilles et les commentaires sont additionnés, et pas les échelles. Il est normal que les totaux diffèrent.

## Exporter

Dans la première carte des statistiques, choisissez **Exporter** :

| Export                                          | Contenu                    |
| ----------------------------------------------- | -------------------------- |
| **JSON : présentations, votes et commentaires** | Tout, pour un script       |
| **CSV : votes par présentation**                | Une ligne par présentation |
| **CSV : commentaires**                          | Une ligne par commentaire  |

Les commentaires cachés et supprimés ne sont pas exportés. Ceux d’un évènement aux commentaires privés le sont : gardez le fichier privé.

Si votre évènement lit ses présentations d’une URL JSON, l’[API](/fr/help/api/) peut aussi exporter ses votes.

## Les partager avec les orateur·rice·s

La page d’une présentation montre ses votes, et ses commentaires sauf s’ils sont privés : envoyez son lien. Si les commentaires sont privés, envoyez les lignes de l’export sur cette présentation.

Si les résultats sont cachés tant qu’on n’a pas voté, ajoutez `?displayVotes=true` au lien.

## Repartir de zéro

**Paramètres**, puis **Réinitialiser les votes à zéro** supprime tous les votes et les commentaires, par exemple après une répétition. C’est définitif. Les éditeur·rice·s de l’organisation ne peuvent pas le faire, sauf s’ils ou elles sont membres de l’évènement.
