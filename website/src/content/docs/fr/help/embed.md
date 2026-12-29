---

title: Intégrer les pages
description: Afficher OpenFeedback dans une iframe ou une application mobile, avec ses paramètres d’URL, ou utiliser une bibliothèque de la communauté.
---

## Dans une page web

```html
<iframe
    src="https://openfeedback.io/<id de l’évènement>/2027-06-24/<id de la présentation>?hideHeader=true"
    title="Votre avis sur cette présentation"
    width="100%"
    height="700"
></iframe>
```

Dans une application mobile, ouvrez la même adresse dans une web view.

## Paramètres

| Paramètre                          | Effet                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `hideHeader=true`                  | Cache l’en-tête de l’évènement et la recherche. Sur la page d’une présentation, cache aussi son titre, sa date et ses orateur·rice·s |
| `forceColorScheme=light` ou `dark` | Force le thème clair ou sombre. Par défaut, la page suit l’appareil                                                                  |
| `displayVotes=true`                | Affiche les résultats même si l’évènement les cache tant qu’on n’a pas voté. Les commentaires privés restent privés                  |

Les liens à l’intérieur de la page ne gardent pas les paramètres. Donnez l’adresse complète de la présentation ou de la journée, comme ci-dessus : `/<id de l’évènement>` seul redirige vers une journée et les perd.

## Bibliothèques

Il n’y a pas de bibliothèque officielle. La communauté en a fait une pour Android, en Kotlin : [openfeedback-android-sdk](https://github.com/paug/openfeedback-android-sdk), par Gérard Paligot et Martin Bonnin.

## Avec votre propre interface

L’[API](/fr/help/api/) gère les présentations et lit les votes. Elle ne peut pas envoyer de vote : utilisez les pages ci-dessus pour cela.
