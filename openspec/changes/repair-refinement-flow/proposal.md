## Why

Le raffinage depuis la session mining remplace les quantités des lignes produites sans enregistrer la session de raffinage ni les liens de consommation. Cela empêche de retracer la transformation. Le parcours stock enregistre une session et un lot, et les lignes produites existent bien en base, comme confirmé.

## What Changes

- Faire de RefinageModal le point d'entrée commun aux deux périmètres, avec sélection de recette, raffineur et quantité maximale par défaut.
- Enregistrer chaque raffinage dans une session dédiée avec ses consommations, son résultat et sa recette, tout en conservant le résultat dans la session mining lorsque celle-ci est la source.
- Isoler strictement les ingrédients du stock et ceux de la session mining ; conserver le TT du loot mining.
- Garantir la persistance de la ligne produite et, pour le stock, du lot qui en découle.

## Capabilities

### New Capabilities

- `refinement-flow`: parcours et traçabilité du raffinage en stock et en session mining.

### Modified Capabilities

Aucune spécification existante.

## Impact

Modale et points d'entrée client, API de raffinage, services et repositories des sessions, lignes et lots, modèle et migration éventuels, calculs de disponibilité et tests d'intégration.
