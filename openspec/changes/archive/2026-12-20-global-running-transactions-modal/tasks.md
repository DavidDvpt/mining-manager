# Tasks

## 1. Module des transactions en cours

- [x] 1.1 Déplacer la modale et ses éléments propres dans `modules/runningTransactions`, mutualiser les colonnes et helpers existants et supprimer les doublons ; vérifier les imports et les exports.
- [x] 1.2 Reprendre la liste unique, les totaux décimaux et les états de chargement, erreur et vide ; vérifier par des tests incluant plusieurs ventes, zéro vente et les erreurs de chargement.
- [x] 1.3 Reprendre le changement de statut, le verrouillage, l'erreur et l'invalidation des transactions et stocks ; vérifier les cas de succès, échec et mutation en cours par des tests.
- [x] 1.4 Créer le contexte global et monter une instance de la modale sous le provider de requêtes ; vérifier l'ouverture, la fermeture et l'absence de requête tant qu'elle est fermée.

## 2. Navigation et intégration

- [x] 2.1 Ajouter le bouton traduit en bas du composant commun de sidebar ; vérifier son fonctionnement dans les sections mining et item sans changement d'URL.
- [x] 2.2 Supprimer la route, la page, l'entrée de navigation et leurs références obsolètes ; vérifier que l'ancienne URL n'ouvre plus la page et adapter les tests concernés.
- [x] 2.3 Vérifier l'intégration client avec les cibles Nx adaptées, notamment les tests et le contrôle de types, et corriger toute régression liée au changement.
- [x] 2.4 Ajouter sur l'accueil un bouton traduit utilisant le contexte global, à un emplacement provisoire ; vérifier l'ouverture et la fermeture de la modale sans changement d'URL.

## Workflow follow-up

- Coordonner l'archivage du changement `running-transactions-sales-totals` pour que sa spec visant la page ne contredise pas la modale, puis archiver ce changement après validation.

Les deux specs principales sont synchronisées et validées. Le changement des totaux a été archivé avec une exigence portant sur la modale.
