---

title: Accessibilité
description: Ce qui est fait pour l’accessibilité d’OpenFeedback, comment c’est vérifié, et ce qui ne l’est pas.
---

OpenFeedback est conçu pour être utilisé par tout le monde, au clavier aussi.

## Ce qui est vérifié

Les pages où le public vote et l’administration des évènements et des organisations sont vérifiées avec [axe](https://github.com/dequelabs/axe-core) à chaque modification du code, avec leurs menus et leurs fenêtres. Les pages de ce site aussi. Un problème signalé fait échouer nos tests.

## Ce qui ne l’est pas

Les vérifications automatiques ne trouvent pas tout :

- OpenFeedback n’a pas été audité selon les WCAG ou le RGAA, et nous n’affirmons pas y être conformes.
- Nous ne l’avons pas testé avec des lecteurs d’écran.

## Limites connues

- Dans le sélecteur de couleur de l’administration, la pipette et le passage entre HEX, RGB et HSL ne marchent qu’à la souris. Les curseurs et le champ HEX marchent au clavier.
- Les logos, les photos et les textes d’un évènement viennent de son équipe d’organisation.

## Signaler un problème

Si quelque chose vous gêne, dites-le-nous : [écrivez-nous](/fr/contact/), ou [ouvrez une issue sur GitHub](https://github.com/HugoGresse/open-feedback/issues/new). Précisez la page, et ce que vous utilisez pour naviguer (par exemple un lecteur d’écran, ou le clavier seul).
