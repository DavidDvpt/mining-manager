# Design

## Context

Les utilitaires partagés existent à deux endroits :

- `apps/client/src/shared/utils/` : utilitaires propres au client (`numbers`, `route`, `toolEditing`, `dataList`, `isAvailableInstanceLot`, `getItemCategory`), réexportés par `index.ts`.
- `packages/utils/src/` : utilitaires partagés entre packages (`date.ts`, `string.ts`), réexportés par `index.ts`.

Aucune règle ne demande aujourd'hui de vérifier ces emplacements avant d'écrire une méthode, ni de sortir la logique des composants React.

## Goals / Non-Goals

**Goals**

- Définir une règle claire et vérifiable pour la réutilisation des helpers front.
- Donner un ordre de décision : réutiliser, puis faire évoluer un helper existant, puis créer un helper (de préférence dans `packages/utils`).

**Non-Goals**

- Refactorer les duplications existantes dans le code (hors périmètre de cette change).
- Modifier les règles déjà présentes dans `react-components.md`.

## Decisions

- **Fichier dédié `frontend-helpers.md`** plutôt qu'un ajout dans `react-components.md` : la règle porte sur la logique front en général, pas seulement sur les composants. `react-components.md` reste centré sur les composants et les formulaires.
- **Ordre de décision imposé** :
  1. chercher un utilitaire existant dans `apps/client/src/shared/utils` et `packages/utils` (par nom et par usage) ;
  2. s'il existe et répond au besoin, l'utiliser ;
  3. s'il existe mais diverge légèrement, l'étendre ou le paramétrer plutôt que le copier ;
  4. sinon, créer un helper, dans `packages/utils` s'il est réutilisable hors du client, sinon dans `apps/client/src/shared/utils`.
- **Pas de méthode dans les fichiers React** : toute logique non triviale de transformation, de formatage ou de calcul sort du composant dans un helper, conformément à la règle existante d'extraction de helpers.

## Risks / Trade-offs

- Une règle trop vague ne sera pas appliquée → formulée avec des étapes vérifiables.
- Créer systématiquement dans `packages/utils` alourdirait ce package → la règle ne privilégie `packages/utils` que pour le réutilisable hors client, sinon le dossier client reste la cible.
