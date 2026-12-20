# Proposal

## Why

La DataList impose trop de styles et de réglages implicites, ce qui rend son apparence difficile à adapter. Son API doit laisser les écrans maîtriser la présentation tout en conservant ses fonctions utiles.

## What Changes

- **BREAKING** Représenter les lignes directement dans les données : le consommateur ajoute une ligne `header` au début et une ligne `footer` à la fin si nécessaire ; une ligne sans type est une ligne de corps. Supprimer `showHeader` et `showFooter`.
- Prévoir des styles Flex minimaux pour la liste, les colonnes et les lignes d'en-tête, de corps et de pied ; exposer `listClassName` et `rowClassName` pour les enrichir.
- Chaque définition de ligne porte une seule `rowClassName`, qui enrichit les styles par défaut de son type ; chaque cellule reste personnalisable indépendamment, sans trois propriétés de classe par type de cellule.
- Appliquer la largeur Flex explicitement définie par une colonne ; sans largeur explicite, utiliser le style Flex commun des colonnes.
- Conserver les rendus intégrés, les interactions et les états de chargement, erreur et liste vide ; migrer les écrans consommateurs vers la nouvelle API.

## Capabilities

### New Capabilities

- `data-list`: Structure, personnalisation et comportement de la liste de données partagée.

### Modified Capabilities

Aucune.

## Impact

Le composant partagé `packages/ui/src/data-list`, ses types, ses tests et les écrans clients qui l'utilisent sont concernés. Les styles visuels nécessaires à chaque écran seront portés par ses classes plutôt que par la liste générique.
