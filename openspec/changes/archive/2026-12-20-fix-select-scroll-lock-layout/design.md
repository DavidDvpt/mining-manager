# Design

## Context

`body` porte `max-width: 1280px; margin: 0 auto`. Les primitives Radix modales verrouillent le scroll via `react-remove-scroll-bar` en mode `margin`, qui réécrit les marges du `body`.

## Goals / Non-Goals

**Goals**

- Garder la page centrée et à largeur constante quand un Select ou un Dialog est ouvert.

**Non-Goals**

- Modifier le comportement des composants Radix (`modal`, verrouillage du scroll).

## Decisions

- **Centrer `#root` plutôt que `body`** : la bibliothèque ne touche que `body`, le conteneur applicatif reste stable. Alternative écartée : surcharger `body[data-scroll-locked]` avec `!important`, fragile et dépendante des internes de la bibliothèque.

## Risks / Trade-offs

- Les éléments portés dans des portails (hors `#root`) ne sont plus contraints à 1280px → ils sont positionnés en `fixed`/absolu par Radix ou Sonner, donc sans impact.
