# Helpers front

## Chasse aux duplications

- Avant d'écrire une logique, chercher si elle existe déjà dans le dépôt (par nom et par usage).
- Ne jamais copier-coller une fonction existante : réutiliser l'implémentation ou la faire évoluer.
- Si deux fichiers contiennent la même logique, la sortir dans un helper partagé.

## Vérifier les utilitaires existants

- Avant d'utiliser ou d'écrire une méthode utilitaire (formatage, parsing, calcul, transformation de données, manipulation de routes), vérifier les utilitaires existants :
  - `apps/client/src/shared/utils/` (utilitaires du client, réexportés par `index.ts`) ;
  - `packages/utils/src/` (utilitaires partagés entre packages, réexportés par `index.ts`).
- Utiliser l'existant lorsqu'il répond au besoin.
- Si un utilitaire existe mais ne couvre que partiellement le besoin, l'étendre ou le paramétrer plutôt que le dupliquer.

## Pas de méthodes dans les fichiers React

- Ne pas définir de méthode utilitaire directement dans un fichier de composant React.
- Toute logique non triviale de transformation, de formatage ou de calcul doit sortir du composant :
  - si un helper existant convient, l'importer ;
  - si un helper existant doit évoluer, le modifier ou l'étendre ;
  - sinon, créer un helper.

## Emplacement des nouveaux helpers

- Privilégier `packages/utils/src/` pour tout helper réutilisable hors du client.
- Utiliser `apps/client/src/shared/utils/` uniquement pour un helper propre au client.
- Ajouter l'export au fichier `index.ts` du dossier concerné.
