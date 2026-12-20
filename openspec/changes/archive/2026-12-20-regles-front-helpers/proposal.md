# Proposal

## Why

Le frontend accumule des méthodes utilitaires dupliquées et des fonctions définies directement dans les fichiers React. Cela rend le code plus difficile à relire, multiplie les implémentations divergentes d'une même logique et ralentit les revues. Une règle explicite doit guider les contributions futures.

## What Changes

- Ajouter un fichier de règles dédié aux helpers front dans `.agents/rules/` (`frontend-helpers.md`) qui impose :
  - la chasse aux duplications de code avant d'ajouter une logique ;
  - la vérification systématique des utilitaires existants dans `apps/client/src/shared/utils` et `packages/utils` avant d'utiliser ou d'écrire une méthode ;
  - l'utilisation de l'existant, ou la modification / création d'un helper, plutôt que la définition de méthodes dans les fichiers React ;
  - la création préférentielle des nouveaux helpers réutilisables dans `packages/utils`.
- Aucun changement de code applicatif ni de comportement système.

## Capabilities

### New Capabilities

Aucune. Il s'agit d'une règle de contribution, sans comportement système à spécifier.

### Modified Capabilities

Aucune.

## Impact

- Fichiers de règles : `.agents/rules/frontend-helpers.md` (nouveau).
- Aucun impact sur le code applicatif, les API, les dépendances ou les specs existantes.
- Les contributions front futures doivent respecter la règle ; les revues peuvent s'y référer.
